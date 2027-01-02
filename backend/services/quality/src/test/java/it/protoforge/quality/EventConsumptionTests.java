package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;

import com.rabbitmq.client.GetResponse;
import it.protoforge.quality.application.IncomingEvents.Result;
import it.protoforge.quality.application.IncomingEvents.Unprocessable;
import it.protoforge.quality.application.Inspections;
import it.protoforge.quality.application.ProductionFacts;
import it.protoforge.quality.domain.Inspecting.Outcome;
import it.protoforge.quality.domain.Inspecting.Report;
import it.protoforge.quality.infrastructure.messaging.EventReader;
import it.protoforge.quality.infrastructure.messaging.OutboxRelay;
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
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * TSK-10, events received by Quality from a real RabbitMQ and saved on a real PostgreSQL: duplicates, superseded and
 * unprocessable messages, attempts, redeliveries and concurrent consumers. The real listener does the work.
 */
@SpringBootTest
@ExtendWith(OutputCaptureExtension.class)
class EventConsumptionTests {
    private static final String QUEUE = "quality.production-events", DLQ = QUEUE + ".dlq", OUT = "production.quality-events";
    private static final Duration LIMIT = Duration.ofSeconds(20);

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) { QualityDatabase.register(registry); Tokens.register(registry); Broker.register(registry); }

    @Autowired JdbcTemplate jdbc;
    @Autowired RabbitListenerEndpointRegistry listeners;
    @Autowired Inspections inspections;
    @Autowired OutboxRelay relay;
    @Autowired EventReader reader;
    @MockitoSpyBean ProductionFacts facts;

    @BeforeEach
    void isolate() throws Exception {
        for (String queue : List.of(QUEUE, DLQ, OUT)) Broker.drain(queue);
        QualityTables.clear(jdbc);
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken("test", null, "ROLE_quality"));
    }
    @AfterEach
    void stop() { listen(false); SecurityContextHolder.clearContext(); }

    private void listen(boolean on) {
        var container = listeners.getListenerContainer("production-events");
        if (on) container.start(); else container.stop();
    }
    private static void publish(ObjectNode event) throws Exception { Broker.publish(event.get("eventType").asString(), event.toString()); }
    private static void await(String what, Supplier<Boolean> condition) throws InterruptedException {
        long end = System.nanoTime() + LIMIT.toNanos();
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
    private int rows(String table) { return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class); }
    private Map<String, String> inbox() {
        var result = new HashMap<String, String>();
        jdbc.query("SELECT event_id, result FROM inbox_events", r -> { result.put(r.getString(1), r.getString(2)); });
        return result;
    }
    private static String id(JsonNode event) { return event.get("eventId").asString(); }
    private List<Object> state() {
        var all = new ArrayList<Object>();
        for (String t : List.of("lots", "pieces", "inspections", "completed_reworks", "operation_completions", "outbox_events")) all.add(jdbc.queryForList("SELECT * FROM " + t + " ORDER BY 1"));
        return all;
    }
    /** The dead letters, which keep the original body, key and cause. */
    private static List<GetResponse> deadLetters(int expected) throws Exception {
        var found = new ArrayList<GetResponse>();
        await("messaggi in DLQ", () -> { try { found.addAll(Broker.drain(DLQ)); } catch (Exception e) { throw new IllegalStateException(e); } return found.size() >= expected; });
        assertThat(found).hasSize(expected);
        return found;
    }

    @Test
    void theLotOpensOnlyWithTheLastOperationInAnyOrder(CapturedOutput log) throws Exception {
        var cut = Events.example("cutCompleted"); var drill = Events.example("drillCompleted");
        publish(cut);
        listen(true);
        await("CUT", () -> inbox().containsKey(id(cut)));
        assertThat(inbox()).containsEntry(id(cut), "RECORDED");
        assertThat(rows("lots")).isZero();
        publish(drill);
        await("DRILL", () -> inbox().containsKey(id(drill)));
        assertThat(inbox()).containsEntry(id(drill), "APPLIED");
        assertThat(jdbc.queryForMap("SELECT work_order_code, quantity FROM lots")).containsEntry("work_order_code", "PF-026").containsEntry("quantity", 20);
        assertThat(rows("pieces")).isZero();
        // The order between the two facts is not guaranteed: the opposite one gives the same lot.
        listen(false);
        QualityTables.clear(jdbc);
        publish(drill); publish(cut);
        listen(true);
        await("ordine inverso", () -> inbox().size() == 2);
        assertThat(inbox()).containsEntry(id(cut), "RECORDED").containsEntry(id(drill), "APPLIED");
        assertThat(rows("lots")).isEqualTo(1);
        assertThat(Broker.drain(DLQ)).isEmpty();
    }

    @Test
    void duplicatesAndAlreadyAppliedFactsChangeNothing(CapturedOutput log) throws Exception {
        var mill = Events.example("millCompleted");
        publish(mill); publish(mill);
        listen(true);
        await("APPLIED e DUPLICATE", () -> count(log, id(mill) + ": DUPLICATE") == 1);
        assertThat(count(log, id(mill) + ": APPLIED")).isEqualTo(1);
        var before = state();
        var copy = Events.copy(mill);
        ((ObjectNode) copy.get("payload")).put("shift", "A");
        publish(copy);
        await("ALREADY_APPLIED", () -> "ALREADY_APPLIED".equals(inbox().get(id(copy))));
        publish(mill);
        await("ancora DUPLICATE", () -> count(log, id(mill) + ": DUPLICATE") == 2);
        assertThat(state()).isEqualTo(before);
        assertThat(Broker.drain(DLQ)).isEmpty();
    }

    @Test
    void aReworkReopensThePieceOnceAndASupersededVersionIsIgnored() throws Exception {
        String piece = "PF-DEMO-005-P002";
        var defect = new Report(Outcome.REJECTED, "SURFACE_DEFECT", null);
        publish(Events.example("millCompleted"));
        listen(true);
        await("lotto", () -> rows("lots") == 1);
        inspections.inspect(Events.PFD005, piece, 1, defect);
        var first = Events.rework(Events.PFD005, "PF-DEMO-005", piece, 1);
        publish(first);
        await("prima rilavorazione", () -> "APPLIED".equals(inbox().get(id(first))));
        assertThat(inspections.piece(Events.PFD005, piece).nextNumber()).isEqualTo(2);
        inspections.inspect(Events.PFD005, piece, 2, defect);
        var same = Events.copy(first);
        publish(same);
        await("stesso fatto", () -> "ALREADY_APPLIED".equals(inbox().get(id(same))));
        var second = Events.rework(Events.PFD005, "PF-DEMO-005", piece, 2);
        publish(second);
        await("seconda rilavorazione", () -> "APPLIED".equals(inbox().get(id(second))));
        var before = state();
        var old = Events.copy(first);
        publish(old);
        await("versione superata", () -> "SUPERSEDED".equals(inbox().get(id(old))));
        assertThat(state()).isEqualTo(before);
        assertThat(inspections.piece(Events.PFD005, piece).nextNumber()).isEqualTo(3);
    }

    @Test
    void unprocessableMessagesGoToTheDeadLetterQueueAtOnceWithoutStoppingTheOthers(CapturedOutput log) throws Exception {
        publish(Events.example("millCompleted"));
        listen(true);
        await("lotto", () -> rows("lots") == 1);
        var before = state();
        var bad = new LinkedHashMap<String, String>();
        bad.put(Events.copy(Events.example("millCompleted")).put("eventVersion", 2).toString(), "UNSUPPORTED_VERSION");
        bad.put("{\"eventId\":", "MALFORMED");
        var quantity = Events.copy(Events.example("millCompleted")); ((ObjectNode) quantity.get("payload")).put("quantity", 6);
        bad.put(quantity.toString(), "INCONSISTENT_FACT");
        for (var body : bad.keySet()) Broker.publish("production.operation-completed", body);
        for (var rework : List.of(Events.rework(Events.PFD005, "PF-DEMO-005", "PF-DEMO-005-P001", 1), Events.rework(Events.PFD005, "PF-DEMO-005", "PF-DEMO-005-P006", 1),
                Events.rework(UUID.randomUUID(), "PF-DEMO-005", "PF-DEMO-005-P001", 1))) {
            bad.put(rework.toString(), "INCONSISTENT_FACT");
            publish(rework);
        }
        for (var c : Events.DATA.get("semanticCounterexamples")) {
            if (c.get("schema").asString().equals("InspectionRecordedEvent")) continue;
            bad.put(c.get("value").toString(), "INCONSISTENT_FACT");
            publish((ObjectNode) c.get("value"));
        }
        var valid = Events.example("cutCompleted");
        publish(valid);
        await("il messaggio valido in fondo", () -> inbox().containsKey(id(valid)));
        var dead = deadLetters(bad.size());
        assertThat(dead.stream().map(Broker::text)).containsExactlyInAnyOrderElementsOf(bad.keySet());
        for (var cause : new HashSet<>(bad.values())) {
            assertThat(count(log, "Messaggio in DLQ: " + cause)).as(cause).isEqualTo(Collections.frequency(bad.values(), cause));
        }
        assertThat(count(log, "Messaggio in DLQ")).isEqualTo(count(log, "tentativi 1,"));
        assertThat(dead.getFirst().getProps().getHeaders().get("x-death").toString()).contains("rejected", QUEUE);
        assertThat(inbox()).hasSize(2);
        assertThat(state().subList(0, 4)).isEqualTo(before.subList(0, 4));
    }

    @Test
    void temporaryErrorsAreRetriedThreeTimesWithGrowingWaitsThenRecoveredByHand(CapturedOutput log) throws Exception {
        var calls = new ConcurrentLinkedQueue<Long>();
        var failures = new java.util.concurrent.atomic.AtomicInteger(2);
        Mockito.doAnswer(i -> {
            calls.add(System.nanoTime());
            if (failures.getAndDecrement() > 0) throw new CannotCreateTransactionException("database fermo");
            return i.callRealMethod();
        }).when(facts).apply(any());
        var mill = Events.example("millCompleted");
        publish(mill);
        listen(true);
        await("terzo tentativo", () -> inbox().containsKey(id(mill)));
        logged(log, id(mill) + ": APPLIED, tentativo 3");
        var times = new ArrayList<>(calls);
        assertThat(Duration.ofNanos(times.get(1) - times.get(0))).isBetween(Duration.ofMillis(990), Duration.ofMillis(2000));
        assertThat(Duration.ofNanos(times.get(2) - times.get(1))).isBetween(Duration.ofMillis(2990), Duration.ofMillis(4500));
        Mockito.reset(facts);
        assertThat(Broker.drain(DLQ)).isEmpty();

        // A real outage, longer than the attempts: the valid message ends in the dead letter queue.
        var cut = Events.example("cutCompleted");
        QualityDatabase.pause();
        List<GetResponse> dead;
        try {
            publish(cut);
            dead = deadLetters(1);
        } finally {
            QualityDatabase.unpause();
        }
        assertThat(count(log, "Messaggio in DLQ: RETRIES_EXHAUSTED, evento " + id(cut) + ", tentativi 3")).isEqualTo(1);
        assertThat(inbox()).doesNotContainKey(id(cut));
        // A person publishes it again on the exchange with its original key.
        Broker.publish("production.operation-completed", Broker.text(dead.getFirst()));
        await("recupero a mano", () -> "RECORDED".equals(inbox().get(id(cut))));
    }

    @Test
    void aStopBetweenCommitAndAcknowledgementDeliversADuplicate(CapturedOutput log) throws Exception {
        var mill = Events.example("millCompleted");
        publish(mill);
        // The effects are committed, then the channel closes without an ACK, as when the process dies.
        Broker.admin(c -> {
            var message = c.basicGet(QUEUE, false);
            assertThat(facts.apply(reader.read(message.getBody()))).isEqualTo(Result.APPLIED);
            return null;
        });
        var before = state();
        listen(true);
        await("riconsegna", () -> count(log, id(mill) + ": DUPLICATE") == 1);
        assertThat(state()).isEqualTo(before);
        assertThat(Broker.drain(QUEUE)).isEmpty();
    }

    @Test
    void theAcknowledgementLeavesOnlyAfterTheCommit(CapturedOutput log) throws Exception {
        var mill = Events.example("millCompleted");
        var entered = new CountDownLatch(1); var resume = new CountDownLatch(1);
        Mockito.doAnswer(i -> {
            // The spy runs inside the transaction: stop right after its commit, before the listener returns.
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() {
                    entered.countDown();
                    try { resume.await(15, TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                }
            });
            return i.callRealMethod();
        }).when(facts).apply(any());
        publish(mill);
        listen(true);
        try {
            assertThat(entered.await(10, TimeUnit.SECONDS)).isTrue();
            assertThat(rows("lots")).isEqualTo(1);
            // The connection drops before the listener returns: the broker, still without an ACK, delivers again.
            Broker.dropConnections();
        } finally {
            resume.countDown();
        }
        await("riconsegna", () -> count(log, id(mill) + ": DUPLICATE") == 1);
        assertThat(count(log, id(mill) + ": APPLIED")).isEqualTo(1);
    }

    /** A message that always kills the consumer: the broker counts the redeliveries and gives up. */
    @Test
    void aMessageThatKillsTheProcessDoesNotCircleForever() throws Exception {
        publish(Events.example("millCompleted"));
        int deliveries = 0;
        while (deliveries < 20) {
            boolean delivered = Broker.admin(c -> {
                for (int i = 0; i < 40; i++) {
                    if (c.basicGet(QUEUE, false) != null) return true; // the channel closes without an ACK
                    Thread.sleep(25);
                }
                return false;
            });
            if (!delivered) break;
            deliveries++;
        }
        assertThat(deliveries).as("prima consegna e 5 riconsegne").isEqualTo(6);
        assertThat(deadLetters(1).getFirst().getProps().getHeaders().get("x-death").toString()).contains("delivery_limit");
    }

    /** Dataset race same-event-two-consumers: both transactions are open before either saves the event. */
    @Test
    void twoConsumersOfTheSameEventHaveOneEffect() throws Exception {
        for (int round = 0; round < 3; round++) {
            QualityTables.clear(jdbc);
            assertThat(together(Events.example("drillCompleted"), Events.example("drillCompleted"))).containsExactlyInAnyOrder("APPLIED", "DUPLICATE");
            assertThat(rows("lots")).isEqualTo(1);
            assertThat(rows("inbox_events")).isEqualTo(1);
            assertThat(rows("operation_completions")).isEqualTo(1);
        }
    }

    /** The same fact under two eventIds: the natural key stops the second, which succeeds when repeated. */
    @Test
    void theNaturalKeyProtectsFromTheSameFactUnderTwoIds() throws Exception {
        var drill = Events.example("drillCompleted"); var copy = Events.copy(drill);
        var results = together(drill, copy);
        assertThat(results).contains("APPLIED");
        assertThat(results).anyMatch(r -> r.equals("DataIntegrityViolationException") || r.equals("ALREADY_APPLIED"));
        assertThat(facts.apply(reader.read(Events.bytes(results.get(0).equals("APPLIED") ? copy : drill)))).isIn(Result.ALREADY_APPLIED, Result.DUPLICATE);
        assertThat(rows("lots")).isEqualTo(1);
    }

    private List<String> together(ObjectNode a, ObjectNode b) throws Exception {
        try (var c = QualityDatabase.connect(); var pool = Executors.newFixedThreadPool(2)) {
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
    void theInspectionEventReachesTheQueueOfProduction() throws Exception {
        facts.apply(reader.read(Events.bytes(Events.example("millCompleted"))));
        var report = new Report(Outcome.ACCEPTED, null, "nota interna");
        assertThat(inspections.inspect(Events.PFD005, "PF-DEMO-005-P001", 1, report).recorded()).isTrue();
        assertThat(inspections.inspect(Events.PFD005, "PF-DEMO-005-P001", 1, report).recorded()).isFalse();
        assertThat(relay.relay(20)).isEqualTo(1);
        assertThat(relay.relay(20)).isZero();
        var messages = Broker.drain(OUT);
        assertThat(messages).hasSize(1);
        assertThat(messages.getFirst().getProps().getType()).isEqualTo("quality.inspection-recorded");
        assertThat(Broker.text(messages.getFirst())).isEqualTo(jdbc.queryForObject("SELECT body FROM outbox_events WHERE published_at IS NOT NULL", String.class));
    }
}
