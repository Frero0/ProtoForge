package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;

import com.rabbitmq.client.GetResponse;
import it.protoforge.production.application.IncomingEvents.Unprocessable;
import it.protoforge.production.application.MachineFacts;
import it.protoforge.production.infrastructure.messaging.EventReader;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mockito;
import org.springframework.amqp.rabbit.listener.RabbitListenerEndpointRegistry;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.CannotCreateTransactionException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** TSK-12, stoppages and restorations received by Production from a real RabbitMQ and saved on a real PostgreSQL by the real listener. */
@SpringBootTest
@ExtendWith(OutputCaptureExtension.class)
class MachineConsumptionTests {
    private static final String QUEUE = "production.maintenance-events", DLQ = QUEUE + ".dlq", QUALITY = "production.quality-events";
    private static final String SAW = "MC-SAW-01";

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> PlanningDatabase.url("production"));
        registry.add("spring.datasource.username", () -> "production_app");
        registry.add("spring.datasource.password", () -> "production-test-only");
        registry.add("spring.jpa.properties.hibernate.session_factory.statement_inspector", StatementPause.class::getName);
        Broker.register(registry);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired RabbitListenerEndpointRegistry listeners;
    @Autowired EventReader reader;
    @MockitoSpyBean MachineFacts facts;

    @BeforeEach
    void isolate() throws Exception {
        StatementPause.disarm();
        for (String queue : List.of(QUEUE, DLQ, QUALITY)) Broker.drain(queue);
        jdbc.execute("DELETE FROM work_plan_completions; DELETE FROM work_plan_assignments; DELETE FROM work_plan_operations");
        Events.isolate(jdbc);
    }
    @AfterEach
    void stop() {
        for (String id : List.of("maintenance-events", "quality-events")) listeners.getListenerContainer(id).stop();
        StatementPause.disarm();
        jdbc.execute("DELETE FROM machine_states");
    }
    private void listen() { listeners.getListenerContainer("maintenance-events").start(); }

    private static void await(String what, Supplier<Boolean> condition) throws InterruptedException {
        long end = System.nanoTime() + Duration.ofSeconds(20).toNanos();
        while (!condition.get()) {
            assertThat(System.nanoTime()).as(what).isLessThan(end);
            Thread.sleep(20);
        }
    }
    private static long count(CharSequence log, String text) { return log.toString().lines().filter(l -> l.contains(text)).count(); }
    /** The service writes the line after the commit: the row may be visible before the line. Then it must be there once only. */
    private static void logged(CharSequence log, String text) throws InterruptedException {
        await("riga «" + text + "»", () -> count(log, text) > 0);
        assertThat(count(log, text)).as(text).isEqualTo(1);
    }
    private static String id(JsonNode event) { return event.get("eventId").asString(); }
    private String result(JsonNode event) {
        return jdbc.queryForList("SELECT result FROM inbox_events WHERE event_id=?::uuid", String.class, id(event)).stream().findFirst().orElse(null);
    }
    private static void publish(ObjectNode event) throws Exception { Broker.publish(event.get("eventType").asString(), event.toString()); }
    private void received(ObjectNode event, String expected) throws Exception {
        publish(event);
        await(expected, () -> expected.equals(result(event)));
    }
    private List<GetResponse> deadLetters(int expected) throws Exception {
        var dead = new ArrayList<GetResponse>();
        await("DLQ", () -> { try { dead.addAll(Broker.drain(DLQ)); } catch (Exception e) { throw new IllegalStateException(e); } return dead.size() >= expected; });
        return dead;
    }
    private long version(String machine) { return jdbc.queryForList("SELECT version FROM machine_states WHERE machine_id=?", Long.class, machine).stream().findFirst().orElse(-1L); }
    private boolean stopped(String machine) { return version(machine) > 0 && version(machine) % 2 == 1; }

    @Test
    void theMachineFollowsTheVersionCommonToStoppagesAndRestorations(CapturedOutput log) throws Exception {
        listen();
        var first = Events.machine("sawStopped");
        received(first, "APPLIED");
        assertThat(jdbc.queryForMap("SELECT version, stoppage_id::text, reason, restored_at FROM machine_states"))
                .containsEntry("version", 1L).containsEntry("stoppage_id", first.at("/payload/stoppageId").asString()).containsEntry("reason", "BREAKDOWN").containsEntry("restored_at", null);
        received(Events.copy(first), "ALREADY_APPLIED");
        publish(first);
        await("DUPLICATE", () -> count(log, id(first) + ": DUPLICATE") == 1);
        var restored = Events.machine("sawRestored");
        received(restored, "APPLIED");
        assertThat(stopped(SAW)).isFalse();
        received(Events.copy(restored), "ALREADY_APPLIED");
        // An old stoppage under a new eventId does not stop the machine again: the inbox alone would not see the restoration.
        received(Events.copy(first), "SUPERSEDED");
        assertThat(version(SAW)).isEqualTo(2);
        received(Events.machine("sawStoppedAgain"), "APPLIED");
        received(Events.copy(restored), "SUPERSEDED");
        assertThat(version(SAW)).isEqualTo(3);
        // The fourth version is missing, then arrives late.
        var third = Events.stopped(SAW, 3, "OTHER");
        received(third, "APPLIED");
        received(Events.restored(SAW, 2), "SUPERSEDED");
        assertThat(version(SAW)).isEqualTo(5);
        // Another machine starts from its own version; its restoration arrives without the stoppage, which is then old.
        received(Events.restored("MC-SAW-02", 1), "APPLIED");
        received(Events.stopped("MC-SAW-02", 1, "BREAKDOWN"), "SUPERSEDED");
        assertThat(stopped("MC-SAW-02")).isFalse();
        assertThat(Broker.drain(DLQ)).isEmpty();
    }

    @Test
    void unprocessableFactsGoToTheDeadLetterQueueAtOnceWithoutStoppingTheOthers(CapturedOutput log) throws Exception {
        listen();
        var first = Events.machine("sawStopped");
        received(first, "APPLIED");
        var bad = new LinkedHashMap<String, String>();
        bad.put("{\"eventId\":", "MALFORMED");
        // An event of Quality is a known type, but not in this queue.
        bad.put(Events.example("p001Accepted").toString(), "MALFORMED");
        bad.put(Events.copy(first).put("eventVersion", 2).toString(), "UNSUPPORTED_VERSION");
        for (var c : Events.MACHINES.get("semanticCounterexamples")) {
            // On another machine, still at version 0: here the order of the checks would find some of them already applied or old.
            var event = Events.copy((ObjectNode) c.get("value"));
            if (event.get("aggregateId").asString().equals(SAW)) {
                event.put("aggregateId", "MC-DRL-01");
                if (event.at("/payload/machineId").asString().equals(SAW)) ((ObjectNode) event.get("payload")).put("machineId", "MC-DRL-01");
            }
            bad.put(event.toString(), "INCONSISTENT_FACT");
        }
        // Same version with another content: reason, instant, identity; the restoration of another stoppage with the same number.
        var otherReason = Events.copy(first); ((ObjectNode) otherReason.get("payload")).put("reason", "OTHER");
        bad.put(otherReason.toString(), "INCONSISTENT_FACT");
        bad.put(Events.stopped(SAW, 1, "BREAKDOWN").toString(), "INCONSISTENT_FACT");
        bad.put(Events.restored(SAW, 1).toString(), "INCONSISTENT_FACT");
        assertThat(bad).hasSize(3 + 8 + 3);
        for (var body : bad.keySet()) Broker.publish("maintenance.machine-stopped", body);
        received(Events.machine("sawRestored"), "APPLIED");
        assertThat(deadLetters(bad.size()).stream().map(Broker::text)).containsExactlyInAnyOrderElementsOf(bad.keySet());
        for (var cause : new HashSet<>(bad.values())) assertThat(count(log, "Messaggio in DLQ: " + cause)).as(cause).isEqualTo(Collections.frequency(bad.values(), cause));
        assertThat(count(log, "Messaggio in DLQ")).isEqualTo(count(log, "tentativi 1,"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inbox_events", Integer.class)).isEqualTo(2);
        assertThat(jdbc.queryForList("SELECT machine_id FROM machine_states", String.class)).as("nessuna riga dai messaggi rifiutati").containsExactly(SAW);
    }

    @Test
    void eventsNeverChangeOrdersPlansOrCompletions() throws Exception {
        String at = "'2026-12-28T07:00:00Z'";
        jdbc.execute("INSERT INTO work_plan_operations (work_order_id, sequence, status, version, machine_id, operator_id) VALUES ('" + Events.PF026 + "',1,'ASSIGNED',1,'" + SAW + "','OP-02'),('" + Events.PF026 + "',2,'UNASSIGNED',0,NULL,NULL)");
        jdbc.execute("INSERT INTO work_plan_assignments (work_order_id, sequence, operation_version, machine_id, operator_id, assigned_at) VALUES ('" + Events.PF026 + "',1,1,'" + SAW + "','OP-02'," + at + ")");
        var before = unrelated();
        listen();
        received(Events.stopped(SAW, 1, "BREAKDOWN"), "APPLIED");
        assertThat(unrelated()).isEqualTo(before);
        received(Events.restored(SAW, 1), "APPLIED");
        assertThat(unrelated()).isEqualTo(before);
    }
    /** Every table except the projection and the inbox. */
    private Map<String, Object> unrelated() {
        var all = new TreeMap<String, Object>();
        for (String t : jdbc.queryForList("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename NOT IN ('machine_states','inbox_events','flyway_schema_history')", String.class)) {
            all.put(t, jdbc.queryForList("SELECT t::text FROM " + t + " t ORDER BY 1"));
        }
        assertThat(all).containsKeys("work_orders", "work_plan_operations", "work_plan_assignments", "work_plan_completions", "outbox_events");
        return all;
    }

    @Test
    void temporaryErrorsAreRetriedAndThenLeftToAPerson(CapturedOutput log) throws Exception {
        var failures = new AtomicInteger(5);
        Mockito.doAnswer(i -> {
            if (failures.getAndDecrement() > 0) throw new CannotCreateTransactionException("database fermo");
            return i.callRealMethod();
        }).when(facts).apply(any());
        var event = Events.machine("sawStopped");
        publish(event);
        listen();
        assertThat(deadLetters(1)).hasSize(1);
        assertThat(count(log, "Messaggio in DLQ: RETRIES_EXHAUSTED, evento " + id(event) + ", tentativi 3")).isEqualTo(1);
        assertThat(version(SAW)).isEqualTo(-1);
        // Published again by hand: two more failures, then the third attempt succeeds.
        received(event, "APPLIED");
        logged(log, id(event) + ": APPLIED, tentativo 3");
    }

    @Test
    void aStuckEventOfMaintenanceDoesNotDelayThoseOfQuality() throws Exception {
        var entered = new CountDownLatch(1); var resume = new CountDownLatch(1);
        Mockito.doAnswer(i -> {
            entered.countDown();
            assertThat(resume.await(20, TimeUnit.SECONDS)).isTrue();
            return i.callRealMethod();
        }).when(facts).apply(any());
        listen();
        listeners.getListenerContainer("quality-events").start();
        var stoppage = Events.machine("sawStopped");
        try {
            publish(stoppage);
            assertThat(entered.await(10, TimeUnit.SECONDS)).isTrue();
            var outcome = Events.example("p001Accepted");
            Broker.publish("quality.inspection-recorded", outcome.toString());
            await("esito di Qualità", () -> "APPLIED".equals(result(outcome)));
            assertThat(result(stoppage)).isNull();
        } finally { resume.countDown(); }
        await("fermo", () -> "APPLIED".equals(result(stoppage)));
    }

    // ---------------------------------------------------------------- races between two consumers

    private Overlap<String> together(ObjectNode first, ObjectNode second) throws Exception { return Overlap.of("update machine_states", () -> apply(first), () -> apply(second)); }
    private String apply(ObjectNode event) {
        try { return facts.apply(reader.readMachine(Events.bytes(event))).name(); }
        catch (Unprocessable | org.springframework.dao.DataAccessException e) { return e.getClass().getSimpleName(); }
    }
    private void clean(boolean rowPresent) {
        StatementPause.disarm();
        Events.isolate(jdbc);
        if (rowPresent) jdbc.update("INSERT INTO machine_states (machine_id, version) VALUES (?, 0)", SAW);
    }

    @Test
    void concurrentConsumersAreSerializedOnTheMachine() throws Exception {
        var stop = Events.machine("sawStopped"); var restore = Events.machine("sawRestored");
        for (boolean rowPresent : new boolean[] {false, true}) {
            clean(rowPresent);
            assertThat(together(stop, stop)).as("stesso evento").isEqualTo(new Overlap<>("APPLIED", "DUPLICATE", true));
            assertThat(version(SAW)).isEqualTo(1);
            assertThat(jdbc.queryForObject("SELECT count(*) FROM inbox_events", Integer.class)).isEqualTo(1);
            clean(rowPresent);
            assertThat(together(stop, Events.copy(stop))).as("stesso fatto").isEqualTo(new Overlap<>("APPLIED", "ALREADY_APPLIED", true));
            clean(rowPresent);
            assertThat(together(stop, restore)).as("fermo, poi ripristino").isEqualTo(new Overlap<>("APPLIED", "APPLIED", true));
            assertThat(version(SAW)).isEqualTo(2);
            clean(rowPresent);
            assertThat(together(restore, stop)).as("ripristino, poi fermo").isEqualTo(new Overlap<>("APPLIED", "SUPERSEDED", true));
            assertThat(version(SAW)).isEqualTo(2);
        }
    }

    /** The previous test depends on the lock and on the row created first: without them the old stoppage wins. */
    @Test
    void withoutTheLockTheOldStoppageWins() throws Exception {
        clean(true);
        StatementPause.rewrite(sql -> sql.replace(" FOR UPDATE", ""));
        assertThat(together(Events.machine("sawStopped"), Events.machine("sawRestored"))).isEqualTo(new Overlap<>("APPLIED", "APPLIED", false));
        assertThat(version(SAW)).as("la macchina resta ferma dopo il ripristino").isEqualTo(1);
    }
}
