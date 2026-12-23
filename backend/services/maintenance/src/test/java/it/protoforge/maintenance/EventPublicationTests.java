package it.protoforge.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;

import it.protoforge.maintenance.application.Stoppages;
import it.protoforge.maintenance.domain.Stopping.Report;
import it.protoforge.maintenance.domain.Stopping.StoppageReason;
import it.protoforge.maintenance.infrastructure.messaging.EventPublisher;
import it.protoforge.maintenance.infrastructure.messaging.OutboxRelay;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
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

/**
 * TSK-12, outbox of Maintenance on real PostgreSQL and RabbitMQ: both events, a stopped broker, the failure window between
 * commit and publication, returned messages and concurrent relays. The scheduled relay is off: each test runs it.
 */
@SpringBootTest
class EventPublicationTests {
    private static final String QUEUE = "production.maintenance-events", STOPPED = "maintenance.machine-stopped", RESTORED = "maintenance.machine-restored";
    private static final Report REPORT = new Report(StoppageReason.BREAKDOWN, "Testo che resta in Manutenzione");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        MaintenanceDatabase.register(registry);
        Broker.register(registry);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired Stoppages stoppages;
    @Autowired OutboxRelay relay;
    @MockitoSpyBean EventPublisher publisher;

    @BeforeEach
    void isolate() throws Exception {
        StatementHook.clear();
        MaintenanceDatabase.clear(jdbc);
        Broker.drain(QUEUE);
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken("test", null, "ROLE_maintenance"));
    }
    @AfterEach void logout() { SecurityContextHolder.clearContext(); }

    private int unpublished() { return jdbc.queryForObject("SELECT count(*) FROM outbox_events WHERE published_at IS NULL", Integer.class); }
    /** The relay compares the deadline with the clock of the JVM: an instant already past there, not now() of PostgreSQL. */
    private void due() {
        jdbc.update("UPDATE outbox_events SET next_attempt_at=? WHERE published_at IS NULL", Timestamp.from(Instant.now().minusSeconds(5)));
    }

    @Test
    void stoppageAndRestorationPublishOneConformingEventEachAndARepetitionNone() throws Exception {
        var schema = new ContractSchema(Events.read("contracts/events/events-v1.asyncapi.json"));
        var stopped = stoppages.stop("MC-SAW-01", 1, REPORT).stoppage();
        stoppages.stop("MC-SAW-01", 1, REPORT);
        var restored = stoppages.restore("MC-SAW-01", 1, "Lama sostituita").stoppage();
        stoppages.restore("MC-SAW-01", 1, "Lama sostituita");
        stoppages.stop("MC-SAW-01", 2, REPORT);

        assertThat(relay.relay(20)).isEqualTo(3);
        assertThat(unpublished()).isZero();
        // The messages of one batch travel on more channels: the broker does not guarantee their order, the version does.
        var messages = new ArrayList<>(Broker.drain(QUEUE));
        messages.sort(Comparator.comparing(m -> Events.MAPPER.readTree(m.getBody()).get("aggregateVersion").asLong()));
        assertThat(messages).hasSize(3);
        for (int i = 0; i < 3; i++) {
            var message = messages.get(i);
            JsonNode event = Events.MAPPER.readTree(message.getBody());
            String type = i == 1 ? RESTORED : STOPPED;
            schema.validate(event, schema.component(i == 1 ? "MachineRestoredEvent" : "MachineStoppedEvent"));
            assertThat(event.get("aggregateId").asString()).isEqualTo("MC-SAW-01");
            assertThat(event.get("aggregateVersion").asLong()).as("fermo n: 2n-1, ripristino n: 2n").isEqualTo(i + 1);
            assertThat(event.get("correlationId")).isEqualTo(event.at("/payload/stoppageId"));
            assertThat(event.get("occurredAt")).isEqualTo(event.at(i == 1 ? "/payload/restoredAt" : "/payload/stoppedAt"));
            assertThat(message.getBody()).as("i testi liberi non escono").asString(java.nio.charset.StandardCharsets.UTF_8).doesNotContain("Testo che resta", "Lama sostituita");
            var properties = message.getProps();
            assertThat(properties.getContentType()).isEqualTo("application/json");
            assertThat(properties.getMessageId()).isEqualTo(event.get("eventId").asString());
            assertThat(properties.getType()).isEqualTo(type).isEqualTo(message.getEnvelope().getRoutingKey());
            assertThat(properties.getDeliveryMode()).isEqualTo(2);
            assertThat(Broker.text(message)).isEqualTo(jdbc.queryForObject("SELECT body FROM outbox_events WHERE event_id=?::uuid", String.class, properties.getMessageId()));
        }
        var first = Events.MAPPER.readTree(messages.get(0).getBody()); var second = Events.MAPPER.readTree(messages.get(1).getBody());
        assertThat(first.get("occurredAt").asString()).isEqualTo(stopped.stoppedAt().toString());
        assertThat(second.get("occurredAt").asString()).isEqualTo(restored.restoration().restoredAt().toString());
        assertThat(second.get("correlationId")).isEqualTo(first.get("correlationId"));
    }

    @Test
    void aStoppedBrokerDoesNotPreventTheCommandsAndTheEventsLeaveLater() throws Exception {
        Broker.stop();
        try {
            assertThat(stoppages.stop("MC-SAW-01", 1, REPORT).recorded()).isTrue();
            assertThat(stoppages.restore("MC-SAW-01", 1, "Lama sostituita").recorded()).isTrue();
            relay.relay(20);
            assertThat(unpublished()).isEqualTo(2);
            assertThat(relay.relay(20)).as("attesa prima del nuovo tentativo").isZero();
        } finally {
            Broker.restart();
        }
        due();
        // The client reconnects to the restarted broker in its own time: the relay retries with its own waits, within a limit.
        long limit = System.nanoTime() + Duration.ofSeconds(60).toNanos();
        relay.relay(20);
        while (unpublished() > 0) {
            assertThat(System.nanoTime()).as("eventi pubblicati entro 60 s dal riavvio del broker").isLessThan(limit);
            Thread.sleep(200);
            relay.relay(20);
        }
        assertThat(Broker.drain(QUEUE).stream().map(m -> m.getProps().getMessageId()).distinct()).hasSize(2);
    }

    @Test
    void aStopAfterTheConfirmationPublishesTheSameEventAgain() throws Exception {
        stoppages.stop("MC-SAW-01", 1, REPORT);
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
        stoppages.stop("MC-SAW-01", 1, REPORT);
        Broker.admin(c -> c.queueUnbind(QUEUE, Broker.EXCHANGE, STOPPED));
        try {
            relay.relay(20);
            assertThat(unpublished()).isEqualTo(1);
        } finally {
            Broker.admin(c -> c.queueBind(QUEUE, Broker.EXCHANGE, STOPPED));
        }
        due();
        relay.relay(20);
        assertThat(unpublished()).isZero();
        assertThat(Broker.drain(QUEUE)).hasSize(1);
    }

    /** Both transactions are open, with their rows locked, before either publishes. */
    @Test
    void concurrentRelaysNeverTakeTheSameRow() throws Exception {
        for (int round = 0; round < 3; round++) {
            isolate();
            assertThat(overlappingRelays()).containsExactly(1, 1);
            assertThat(unpublished()).isZero();
            assertThat(jdbc.queryForObject("SELECT sum(attempts) FROM outbox_events", Integer.class)).isEqualTo(2);
            assertThat(Broker.drain(QUEUE)).extracting(m -> m.getProps().getMessageId()).hasSize(2).doesNotHaveDuplicates();
        }
    }

    @Test
    void withoutTheLockTheRelaysPublishTheSameRow() throws Exception {
        StatementHook.rewrite(sql -> sql.replaceAll("(?i) for (no key )?update skip locked", ""));
        overlappingRelays();
        assertThat(Broker.drain(QUEUE)).extracting(m -> m.getProps().getMessageId()).hasSize(2).containsOnly(
                jdbc.queryForObject("SELECT event_id::text FROM outbox_events ORDER BY id LIMIT 1", String.class));
    }

    private List<Integer> overlappingRelays() throws Exception {
        stoppages.stop("MC-SAW-01", 1, REPORT);
        stoppages.stop("MC-SAW-02", 1, REPORT);
        var barrier = new CyclicBarrier(2);
        Mockito.doAnswer(invocation -> {
            barrier.await(5, TimeUnit.SECONDS);
            return invocation.callRealMethod();
        }).when(publisher).publish(anyList());
        try (var pool = Executors.newFixedThreadPool(2)) {
            var a = pool.submit(() -> relay.relay(1)); var b = pool.submit(() -> relay.relay(1));
            return List.of(a.get(20, TimeUnit.SECONDS), b.get(20, TimeUnit.SECONDS));
        } finally { Mockito.reset(publisher); }
    }
}
