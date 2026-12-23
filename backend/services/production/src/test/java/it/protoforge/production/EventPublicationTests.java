package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;

import it.protoforge.production.application.CreateOrder;
import it.protoforge.production.application.WorkOrders;
import it.protoforge.production.application.WorkPlanning;
import it.protoforge.production.domain.WorkOrder;
import it.protoforge.production.infrastructure.messaging.EventPublisher;
import it.protoforge.production.infrastructure.messaging.OutboxRelay;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * TSK-10, outbox of Production on real PostgreSQL and RabbitMQ: fact and event together, the failure window between
 * commit and publication, returned messages and concurrent relays. The scheduled relay is off: each test runs it.
 */
@SpringBootTest
class EventPublicationTests {
    private static final String QUEUE = "quality.production-events", KEY = "production.operation-completed";

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> PlanningDatabase.url("production"));
        registry.add("spring.datasource.username", () -> "production_app");
        registry.add("spring.datasource.password", () -> "production-test-only");
        Broker.register(registry);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired JsonMapper mapper;
    @Autowired WorkOrders orders;
    @Autowired WorkPlanning planning;
    @Autowired OutboxRelay relay;
    @MockitoSpyBean EventPublisher publisher;

    @BeforeEach
    void isolate() throws Exception {
        jdbc.execute("DELETE FROM outbox_events; DELETE FROM work_plan_completions; DELETE FROM work_plan_assignments; DELETE FROM work_plan_operations; DELETE FROM machine_states");
        Broker.drain(QUEUE);
        login();
    }
    @AfterEach void logout() { SecurityContextHolder.clearContext(); }
    private static void login() {
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken("test", null, "ROLE_production"));
    }

    private WorkOrder order(String example) throws Exception {
        var data = mapper.readTree(ContractSchema.ROOT.resolve("contracts/production/work-orders-demo-data.json").toFile()).at("/examples/" + example);
        String code = "T10-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        var order = orders.create(new CreateOrder(code, data.get("quantity").asInt(), data.get("specificationId").asString(),
                data.get("specificationRevision").asInt(), data.get("quoteId").asString()));
        jdbc.update("INSERT INTO material_demands VALUES (?,'{}')", order.id());
        jdbc.update("INSERT INTO material_attempts VALUES (?,?,?,'RESERVED','{\"status\":\"RESERVED\"}')", UUID.randomUUID(), UUID.randomUUID(), order.id());
        return order;
    }
    /** An order with its only operation (MILL) completed: one outbox row. */
    private WorkOrder completed() throws Exception {
        var order = order("secondCreate");
        planning.assign(order.id(), 1, "MC-CNC-01", "OP-04");
        planning.complete(order.id(), 1);
        return order;
    }
    private int unpublished() { return jdbc.queryForObject("SELECT count(*) FROM outbox_events WHERE published_at IS NULL", Integer.class); }
    private int outbox() { return jdbc.queryForObject("SELECT count(*) FROM outbox_events", Integer.class); }
    /** The relay compares the deadline with the clock of the JVM: an instant already past there, not now() of PostgreSQL, which may be ahead. */
    private void due() {
        jdbc.update("UPDATE outbox_events SET next_attempt_at=? WHERE published_at IS NULL", Timestamp.from(Instant.now().minusSeconds(5)));
    }

    @Test
    void everyCompletionSavesOneConformingEventAndAReplayNone() throws Exception {
        var schema = ContractSchema.load(mapper, "contracts/events/events-v1.asyncapi.json");
        var order = order("create");
        planning.assign(order.id(), 1, "MC-SAW-01", "OP-02");
        planning.assign(order.id(), 1, "MC-SAW-02", "OP-02");
        assertThat(outbox()).as("le assegnazioni non pubblicano").isZero();
        var cut = planning.complete(order.id(), 1);
        assertThat(planning.complete(order.id(), 1)).isEqualTo(cut);
        assertThat(outbox()).isEqualTo(1);
        planning.assign(order.id(), 2, "MC-DRL-01", "OP-01");
        var drill = planning.complete(order.id(), 2);
        planning.complete(order.id(), 2);
        assertThat(outbox()).isEqualTo(2);

        assertThat(relay.relay(20)).isEqualTo(2);
        assertThat(unpublished()).isZero();
        // The broker does not guarantee the order of the messages of one batch: the operation does.
        var messages = new ArrayList<>(Broker.drain(QUEUE));
        messages.sort(Comparator.comparing(m -> mapper.readTree(m.getBody()).get("aggregateId").asString()));
        assertThat(messages).hasSize(2);
        for (int i = 0; i < 2; i++) {
            var operation = i == 0 ? cut : drill;
            var message = messages.get(i);
            JsonNode event = mapper.readTree(message.getBody());
            schema.validate(event, schema.component("OperationCompletedEvent"));
            var payload = event.get("payload");
            assertThat(event.get("aggregateId").asString()).isEqualTo(order.id() + ":" + operation.sequence());
            assertThat(event.get("aggregateVersion").asLong()).isEqualTo(operation.completion().operationVersion()).isEqualTo(payload.get("operationVersion").asLong());
            assertThat(event.get("occurredAt")).isEqualTo(payload.get("completedAt"));
            assertThat(event.get("occurredAt").asString()).isEqualTo(operation.completion().completedAt().toString());
            assertThat(event.get("correlationId").asString()).isEqualTo(order.id().toString());
            assertThat(payload.get("completionId").asString()).isEqualTo(operation.completion().completionId().toString());
            assertThat(payload.get("workOrderCode").asString()).isEqualTo(order.code());
            assertThat(payload.get("quantity").asInt()).isEqualTo(20);
            assertThat(payload.get("lastOperation").asBoolean()).isEqualTo(i == 1);
            var properties = message.getProps();
            assertThat(properties.getContentType()).isEqualTo("application/json");
            assertThat(properties.getMessageId()).isEqualTo(event.get("eventId").asString());
            assertThat(properties.getType()).isEqualTo(KEY).isEqualTo(message.getEnvelope().getRoutingKey());
            assertThat(properties.getDeliveryMode()).isEqualTo(2);
            assertThat(Broker.text(message)).isEqualTo(jdbc.queryForObject("SELECT body FROM outbox_events WHERE event_id=?::uuid", String.class, properties.getMessageId()));
        }
        // CUT was reassigned: its version 3 does not make DRILL, version 2, look superseded.
        assertThat(List.of(cut.version(), drill.version())).containsExactly(3L, 2L);
    }

    @Test
    void concurrentCompletionsSaveOneEvent() throws Exception {
        var order = order("secondCreate");
        planning.assign(order.id(), 1, "MC-CNC-01", "OP-04");
        var barrier = new CyclicBarrier(2);
        Callable<UUID> complete = () -> {
            login();
            barrier.await(5, TimeUnit.SECONDS);
            return planning.complete(order.id(), 1).completion().completionId();
        };
        assertThat(new HashSet<>(together(complete, complete))).hasSize(1);
        assertThat(outbox()).isEqualTo(1);
    }

    @Test
    void completionRollsBackWhenTheOutboxCannotBeWritten() throws Exception {
        var order = order("create");
        planning.assign(order.id(), 1, "MC-SAW-01", "OP-02");
        jdbc.execute("ALTER TABLE outbox_events ADD CONSTRAINT ck_test_refused CHECK (event_type = 'none') NOT VALID");
        try {
            assertThatThrownBy(() -> planning.complete(order.id(), 1)).isInstanceOf(org.springframework.dao.DataAccessException.class);
        } finally {
            jdbc.execute("ALTER TABLE outbox_events DROP CONSTRAINT ck_test_refused");
        }
        assertThat(outbox()).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM work_plan_completions", Integer.class)).isZero();
        assertThat(jdbc.queryForMap("SELECT status, machine_id, operator_id FROM work_plan_operations WHERE sequence=1"))
                .containsExactlyInAnyOrderEntriesOf(Map.of("status", "ASSIGNED", "machine_id", "MC-SAW-01", "operator_id", "OP-02"));
        // Once the cause is gone, the same command succeeds with its event.
        planning.complete(order.id(), 1);
        assertThat(outbox()).isEqualTo(1);
    }

    @Test
    void aStoppedBrokerDoesNotPreventTheCompletionAndTheEventLeavesLater() throws Exception {
        Broker.stop();
        try {
            completed();
            assertThat(relay.relay(20)).isEqualTo(1);
            assertThat(unpublished()).isEqualTo(1);
            assertThat(relay.relay(20)).as("attesa prima del nuovo tentativo").isZero();
            due();
            // The relay computes the deadline with the clock of the JVM, in microseconds: the limits come from the same clock.
            var before = Instant.now().truncatedTo(ChronoUnit.MICROS);
            relay.relay(20);
            var after = Instant.now();
            var row = jdbc.queryForMap("SELECT attempts, next_attempt_at FROM outbox_events");
            assertThat(row.get("attempts")).isEqualTo(2);
            assertThat(((Timestamp) row.get("next_attempt_at")).toInstant()).as("attesa crescente")
                    .isBetween(before.plusSeconds(2), after.plusSeconds(2));
        } finally {
            Broker.restart();
        }
        // The client reconnects to the restarted broker in its own time: the relay retries with its own waits, within a limit.
        due();
        long limit = System.nanoTime() + Duration.ofSeconds(60).toNanos();
        relay.relay(20);
        while (unpublished() > 0) {
            assertThat(System.nanoTime()).as("evento pubblicato entro 60 s dal riavvio del broker").isLessThan(limit);
            Thread.sleep(200);
            relay.relay(20);
        }
        assertThat(unpublished()).isZero();
        assertThat(Broker.drain(QUEUE)).hasSize(1);
    }

    @Test
    void aStopAfterTheConfirmationPublishesTheSameEventAgain() throws Exception {
        completed();
        // The transaction that should mark the row fails after the broker confirmed: as if the process had stopped.
        jdbc.execute("ALTER TABLE outbox_events ADD CONSTRAINT ck_test_mark CHECK (published_at IS NULL) NOT VALID");
        try {
            assertThatThrownBy(() -> relay.relay(20)).isInstanceOf(RuntimeException.class);
        } finally {
            jdbc.execute("ALTER TABLE outbox_events DROP CONSTRAINT ck_test_mark");
        }
        assertThat(unpublished()).isEqualTo(1);
        assertThat(relay.relay(20)).isEqualTo(1);
        assertThat(unpublished()).isZero();
        var messages = Broker.drain(QUEUE);
        assertThat(messages).hasSize(2);
        assertThat(Broker.text(messages.get(0))).isEqualTo(Broker.text(messages.get(1)));
    }

    @Test
    void aReturnedMessageIsNotPublishedEvenIfConfirmed() throws Exception {
        completed();
        Broker.admin(c -> c.queueUnbind(QUEUE, Broker.EXCHANGE, KEY));
        try {
            relay.relay(20);
            assertThat(unpublished()).isEqualTo(1);
        } finally {
            Broker.admin(c -> c.queueBind(QUEUE, Broker.EXCHANGE, KEY));
        }
        due();
        relay.relay(20);
        assertThat(unpublished()).isZero();
        assertThat(Broker.drain(QUEUE)).hasSize(1);
    }

    @Test
    void aRefusedMessageStaysWithoutBlockingTheOthers() throws Exception {
        completed();
        jdbc.update("UPDATE outbox_events SET event_type='quality.inspection-recorded'");
        completed();
        // The broker refuses the key of another producer and closes the channel: a retry delivers the valid one.
        for (int i = 0; i < 3 && unpublished() > 1; i++) { relay.relay(20); due(); }
        assertThat(jdbc.queryForList("SELECT event_type FROM outbox_events WHERE published_at IS NULL", String.class)).containsExactly("quality.inspection-recorded");
        assertThat(Broker.drain("production.quality-events")).isEmpty();
        assertThat(Broker.drain(QUEUE)).isNotEmpty();
    }

    /** Dataset race relay-race: both transactions are open, with their rows locked, before either publishes. */
    @Test
    void concurrentRelaysNeverTakeTheSameRow() throws Exception {
        for (int round = 0; round < 3; round++) {
            isolate();
            completed(); completed();
            var barrier = new CyclicBarrier(2);
            Mockito.doAnswer(invocation -> {
                barrier.await(5, TimeUnit.SECONDS);
                return invocation.callRealMethod();
            }).when(publisher).publish(anyList());
            assertThat(together(() -> relay.relay(1), () -> relay.relay(1))).containsExactly(1, 1);
            Mockito.reset(publisher);
            assertThat(unpublished()).isZero();
            assertThat(jdbc.queryForObject("SELECT sum(attempts) FROM outbox_events", Integer.class)).isEqualTo(2);
            assertThat(Broker.drain(QUEUE)).extracting(m -> m.getProps().getMessageId()).hasSize(2).doesNotHaveDuplicates();
        }
    }

    @Test
    void aRelayDoesNotWaitForTheRowsOfAnother() throws Exception {
        completed(); completed();
        var entered = new CountDownLatch(1);
        var resume = new CountDownLatch(1);
        Mockito.doAnswer(invocation -> {
            entered.countDown();
            assertThat(resume.await(10, TimeUnit.SECONDS)).isTrue();
            return invocation.callRealMethod();
        }).when(publisher).publish(anyList());
        try (var pool = Executors.newSingleThreadExecutor()) {
            var first = pool.submit(() -> relay.relay(20));
            assertThat(entered.await(5, TimeUnit.SECONDS)).isTrue();
            long start = System.nanoTime();
            assertThat(relay.relay(20)).isZero();
            assertThat(TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start)).as("sotto il lock timeout di 1 s").isLessThan(900);
            resume.countDown();
            assertThat(first.get(10, TimeUnit.SECONDS)).isEqualTo(2);
        }
        assertThat(Broker.drain(QUEUE)).hasSize(2);
    }

    private static <T> List<T> together(Callable<T> a, Callable<T> b) throws Exception {
        try (var pool = Executors.newFixedThreadPool(2)) {
            var fa = pool.submit(a); var fb = pool.submit(b);
            return List.of(fa.get(20, TimeUnit.SECONDS), fb.get(20, TimeUnit.SECONDS));
        }
    }
}
