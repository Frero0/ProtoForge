package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;

import com.rabbitmq.client.GetResponse;
import it.protoforge.production.application.IncomingEvents.Result;
import it.protoforge.production.application.IncomingEvents.Unprocessable;
import it.protoforge.production.application.QualityFacts;
import it.protoforge.production.application.Reworks;
import it.protoforge.production.domain.Outcomes.PieceStatus;
import it.protoforge.production.infrastructure.messaging.EventReader;
import it.protoforge.production.infrastructure.messaging.OutboxRelay;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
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
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.CannotCreateTransactionException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** TSK-10, outcomes received by Production from a real RabbitMQ and saved on a real PostgreSQL by the real listener. */
@SpringBootTest
@ExtendWith(OutputCaptureExtension.class)
class OutcomeConsumptionTests {
    private static final String QUEUE = "production.quality-events", DLQ = QUEUE + ".dlq", OUT = "quality.production-events";
    private static final String KEY = "quality.inspection-recorded", P020 = "PF-026-P020";

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> PlanningDatabase.url("production"));
        registry.add("spring.datasource.username", () -> "production_app");
        registry.add("spring.datasource.password", () -> "production-test-only");
        Broker.register(registry);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired RabbitListenerEndpointRegistry listeners;
    @Autowired Reworks reworks;
    @Autowired OutboxRelay relay;
    @Autowired EventReader reader;
    @MockitoSpyBean QualityFacts facts;

    @BeforeEach
    void isolate() throws Exception {
        for (String queue : List.of(QUEUE, DLQ, OUT)) Broker.drain(queue);
        Events.isolate(jdbc);
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken("test", null, "ROLE_production"));
    }
    @AfterEach
    void stop() { listeners.getListenerContainer("quality-events").stop(); SecurityContextHolder.clearContext(); }
    private void listen() { listeners.getListenerContainer("quality-events").start(); }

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
    private void received(ObjectNode event, String expected) throws Exception {
        Broker.publish(KEY, event.toString());
        await(expected, () -> expected.equals(result(event)));
    }
    private List<Object> state() {
        var all = new ArrayList<Object>();
        for (String t : List.of("inspected_pieces", "inspection_outcomes", "piece_reworks", "outbox_events", "work_orders")) all.add(jdbc.queryForList("SELECT * FROM " + t + " ORDER BY 1"));
        return all;
    }
    private PieceStatus status() { return reworks.quality(Events.PF026).pieces().getFirst().status(); }

    @Test
    void thePieceFollowsItsOutcomesAndAnOldOneDoesNotBringItBack(CapturedOutput log) throws Exception {
        listen();
        var rejected = Events.example("p020Rejected");
        received(rejected, "APPLIED");
        assertThat(status()).isEqualTo(PieceStatus.REJECTED);
        received(Events.copy(rejected), "ALREADY_APPLIED");
        Broker.publish(KEY, rejected.toString());
        await("DUPLICATE", () -> count(log, id(rejected) + ": DUPLICATE") == 1);
        reworks.request(Events.PF026, P020, 1);
        reworks.complete(Events.PF026, P020, 1);
        assertThat(status()).isEqualTo(PieceStatus.AWAITING_REINSPECTION);
        received(Events.example("p020Accepted"), "APPLIED");
        var before = state();
        received(Events.copy(rejected), "SUPERSEDED");
        assertThat(state()).isEqualTo(before);
        assertThat(status()).isEqualTo(PieceStatus.ACCEPTED);
        assertThat(Broker.drain(DLQ)).isEmpty();
    }

    @Test
    void unprocessableOutcomesGoToTheDeadLetterQueueAtOnceWithoutStoppingTheOthers(CapturedOutput log) throws Exception {
        listen();
        received(Events.example("p020Rejected"), "APPLIED");
        var before = state();
        var bad = new LinkedHashMap<String, String>();
        bad.put("{\"eventId\":", "MALFORMED");
        bad.put(Events.copy(Events.example("p001Accepted")).put("eventVersion", 2).toString(), "UNSUPPORTED_VERSION");
        for (var c : Events.DATA.get("semanticCounterexamples")) {
            if (c.get("schema").asString().equals("InspectionRecordedEvent")) bad.put(Events.copy((ObjectNode) c.get("value")).toString(), "INCONSISTENT_FACT");
        }
        // Second inspection without a completed rework, another first inspection, a skipped number, unknown order, wrong code.
        bad.put(Events.copy(Events.example("p020Accepted")).toString(), "INCONSISTENT_FACT");
        bad.put(Events.inspection(Events.PF026, "PF-026", P020, 1, "OTHER").toString(), "INCONSISTENT_FACT");
        bad.put(Events.inspection(Events.PF026, "PF-026", "PF-026-P002", 2, null).toString(), "INCONSISTENT_FACT");
        bad.put(Events.inspection(UUID.randomUUID(), "PF-026", "PF-026-P002", 1, null).toString(), "INCONSISTENT_FACT");
        bad.put(Events.inspection(Events.PF026, "PF-X", "PF-X-P002", 1, null).toString(), "INCONSISTENT_FACT");
        var changed = Events.copy(Events.example("p020Rejected")); ((ObjectNode) changed.get("payload")).put("defectCode", "OTHER");
        bad.put(changed.toString(), "INCONSISTENT_FACT");
        for (var body : bad.keySet()) Broker.publish(KEY, body);
        var valid = Events.example("p001Accepted");
        received(valid, "APPLIED");
        var dead = new ArrayList<GetResponse>();
        await("DLQ", () -> { try { dead.addAll(Broker.drain(DLQ)); } catch (Exception e) { throw new IllegalStateException(e); } return dead.size() >= bad.size(); });
        assertThat(dead.stream().map(Broker::text)).containsExactlyInAnyOrderElementsOf(bad.keySet());
        for (var cause : new HashSet<>(bad.values())) assertThat(count(log, "Messaggio in DLQ: " + cause)).as(cause).isEqualTo(Collections.frequency(bad.values(), cause));
        assertThat(count(log, "Messaggio in DLQ")).isEqualTo(count(log, "tentativi 1,"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inbox_events", Integer.class)).isEqualTo(2);
        assertThat(jdbc.queryForList("SELECT piece_id FROM inspected_pieces ORDER BY 1", String.class)).as("nessun pezzo dai messaggi rifiutati").containsExactly("PF-026-P001", P020);
        assertThat(state().subList(2, 5)).isEqualTo(before.subList(2, 5));
    }

    @Test
    void temporaryErrorsAreRetriedAndThenLeftToAPerson(CapturedOutput log) throws Exception {
        var failures = new java.util.concurrent.atomic.AtomicInteger(5);
        Mockito.doAnswer(i -> {
            if (failures.getAndDecrement() > 0) throw new CannotCreateTransactionException("database fermo");
            return i.callRealMethod();
        }).when(facts).apply(any());
        var event = Events.example("p001Accepted");
        Broker.publish(KEY, event.toString());
        listen();
        var dead = new ArrayList<GetResponse>();
        await("DLQ", () -> { try { dead.addAll(Broker.drain(DLQ)); } catch (Exception e) { throw new IllegalStateException(e); } return !dead.isEmpty(); });
        assertThat(count(log, "Messaggio in DLQ: RETRIES_EXHAUSTED, evento " + id(event) + ", tentativi 3")).isEqualTo(1);
        assertThat(result(event)).isNull();
        // Published again by hand: two more failures, then the third attempt succeeds.
        received(event, "APPLIED");
        logged(log, id(event) + ": APPLIED, tentativo 3");
    }

    @Test
    void aStopBetweenCommitAndAcknowledgementDeliversADuplicate(CapturedOutput log) throws Exception {
        var event = Events.example("p020Rejected");
        Broker.publish(KEY, event.toString());
        Broker.admin(c -> {
            assertThat(facts.apply(reader.read(c.basicGet(QUEUE, false).getBody()))).isEqualTo(Result.APPLIED);
            return null; // the channel closes without an ACK, as when the process dies
        });
        var before = state();
        listen();
        await("riconsegna", () -> count(log, id(event) + ": DUPLICATE") == 1);
        assertThat(state()).isEqualTo(before);
    }

    /** Two consumers with the same event, then with the same fact under two identifiers: one effect. */
    @Test
    void concurrentConsumersHaveOneEffect() throws Exception {
        for (int round = 0; round < 3; round++) {
            Events.isolate(jdbc);
            var event = Events.example("p020Rejected");
            assertThat(together(event, event)).containsExactlyInAnyOrder("APPLIED", "DUPLICATE");
            Events.isolate(jdbc);
            assertThat(together(event, Events.copy(event))).containsExactlyInAnyOrder("APPLIED", "ALREADY_APPLIED");
            assertThat(jdbc.queryForObject("SELECT count(*) FROM inspection_outcomes", Integer.class)).isEqualTo(1);
        }
    }
    private List<String> together(ObjectNode a, ObjectNode b) throws Exception {
        try (var c = PlanningDatabase.app("production"); var pool = Executors.newFixedThreadPool(2)) {
            c.setAutoCommit(false);
            try (var s = c.createStatement()) { s.execute("LOCK TABLE inbox_events IN ACCESS EXCLUSIVE MODE"); }
            var results = new ArrayList<Future<String>>();
            for (var event : List.of(a, b)) results.add(pool.submit(() -> {
                try { return facts.apply(reader.read(Events.bytes(event))).name(); }
                catch (Unprocessable | org.springframework.dao.DataAccessException e) { return e.getClass().getSimpleName(); }
            }));
            long end = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(900);
            while (jdbc.queryForObject("SELECT count(*) FROM pg_locks WHERE NOT granted AND relation = 'inbox_events'::regclass", Integer.class) < 2) {
                assertThat(System.nanoTime()).as("transazioni sovrapposte").isLessThan(end);
                Thread.sleep(5);
            }
            c.rollback();
            return List.of(results.get(0).get(15, TimeUnit.SECONDS), results.get(1).get(15, TimeUnit.SECONDS));
        }
    }

    @Test
    void theCompletedReworkReachesTheQueueOfQuality() throws Exception {
        facts.apply(reader.read(Events.bytes(Events.example("p020Rejected"))));
        reworks.request(Events.PF026, P020, 1);
        assertThat(relay.relay(20)).as("la decisione non pubblica").isZero();
        var rework = reworks.complete(Events.PF026, P020, 1).changed();
        reworks.complete(Events.PF026, P020, 1);
        assertThat(relay.relay(20)).isEqualTo(1);
        var messages = Broker.drain(OUT);
        assertThat(messages).hasSize(1);
        var event = Events.MAPPER.readTree(messages.getFirst().getBody());
        var schema = new ContractSchema(Events.read("contracts/events/events-v1.asyncapi.json"));
        schema.validate(event, schema.component("ReworkCompletedEvent"));
        assertThat(messages.getFirst().getEnvelope().getRoutingKey()).isEqualTo("production.rework-completed").isEqualTo(event.get("eventType").asString());
        assertThat(event.get("aggregateId").asString()).isEqualTo(P020).isEqualTo(event.at("/payload/pieceId").asString());
        assertThat(event.get("aggregateVersion").asInt()).isEqualTo(1).isEqualTo(event.at("/payload/inspectionNumber").asInt());
        assertThat(event.get("correlationId").asString()).isEqualTo(Events.PF026.toString()).isEqualTo(event.at("/payload/workOrderId").asString());
        assertThat(event.get("occurredAt").asString()).isEqualTo(rework.completedAt().toString()).isEqualTo(event.at("/payload/completedAt").asString());
        assertThat(event.at("/payload/reworkId").asString()).isEqualTo(rework.id().toString());
    }
}
