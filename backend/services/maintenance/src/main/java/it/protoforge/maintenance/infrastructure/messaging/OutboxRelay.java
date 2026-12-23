package it.protoforge.maintenance.infrastructure.messaging;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionOperations;

/**
 * Moves events from the outbox to the broker. A row is marked as published only after the broker confirmed it and
 * did not return it; a stop in between publishes the same event again, with the same eventId.
 */
@Component
public class OutboxRelay {
    private static final Logger LOG = LoggerFactory.getLogger(OutboxRelay.class);
    private final JpaEventOutbox outbox;
    private final EventPublisher publisher;
    private final TransactionOperations transactions;
    public OutboxRelay(JpaEventOutbox outbox, EventPublisher publisher, TransactionOperations transactions) {
        this.outbox = outbox; this.publisher = publisher; this.transactions = transactions;
    }

    /** One batch in one transaction, which holds the row locks until the outcome is saved. Returns the rows taken. */
    public int relay(int batch) {
        return transactions.execute(status -> {
            var rows = outbox.claim(batch);
            if (rows.isEmpty()) return 0;
            var results = publisher.publish(rows.stream()
                    .map(r -> new EventPublisher.Outgoing(r.eventId, r.eventType, r.body)).toList());
            for (int i = 0; i < rows.size(); i++) {
                var row = rows.get(i);
                String failure = results.get(i);
                if (failure == null) {
                    outbox.published(row);
                    LOG.info("Evento pubblicato {} {} aggregato {}", row.eventType, row.eventId, row.aggregateId);
                } else {
                    outbox.failed(row);
                    LOG.warn("Evento non pubblicato {} {}, tentativo {}, prossimo {}: {}", row.eventType, row.eventId,
                            row.attempts, row.nextAttemptAt, failure);
                }
            }
            return rows.size();
        });
    }

    @Configuration
    @EnableScheduling
    @ConditionalOnProperty("events.relay.enabled")
    static class Schedule {
        private final OutboxRelay relay;
        private final int batch;
        Schedule(OutboxRelay relay, @Value("${events.relay.batch}") int batch) { this.relay = relay; this.batch = batch; }

        @Scheduled(fixedDelayString = "${events.relay.delay-millis}")
        void run() {
            try {
                while (relay.relay(batch) == batch) { /* a full batch: more rows may be waiting */ }
            } catch (RuntimeException e) {
                LOG.warn("Relay sospeso fino al prossimo giro: {}", e.getClass().getSimpleName());
            }
        }
    }
}
