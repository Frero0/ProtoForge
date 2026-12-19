package it.protoforge.quality.infrastructure.messaging;

import it.protoforge.quality.application.IncomingEvents.Unprocessable;
import it.protoforge.quality.application.ProductionFacts;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Receives the events of Production. Returning acknowledges the message, after the commit; an exception rejects it to
 * the dead letter queue. The attempts live in this process: if it dies, the broker counts the redeliveries.
 */
@Component
public class ProductionEventListener {
    private static final Logger LOG = LoggerFactory.getLogger(ProductionEventListener.class);
    private final EventReader reader;
    private final ProductionFacts facts;
    private final long[] waits;
    public ProductionEventListener(EventReader reader, ProductionFacts facts, @Value("${events.consumer.retry-millis}") long[] waits) {
        this.reader = reader; this.facts = facts; this.waits = waits;
    }

    @RabbitListener(id = "production-events", queues = "quality.production-events")
    public void receive(Message message) {
        UUID eventId = null;
        for (int attempt = 1; ; attempt++) {
            try {
                var event = reader.read(message.getBody());
                eventId = event.eventId();
                var result = facts.apply(event);
                LOG.info("Evento {} {}: {}, tentativo {}", event.eventType(), eventId, result, attempt);
                return;
            } catch (Unprocessable e) {
                throw deadLetter(e.reason().name(), e.eventId(), attempt, e.getMessage());
            } catch (RuntimeException e) {
                // Database unreachable, lock not obtained, lost race: it may succeed if repeated.
                if (attempt > waits.length) throw deadLetter("RETRIES_EXHAUSTED", eventId, attempt, e.getClass().getSimpleName());
                LOG.warn("Evento {} non elaborato, tentativo {}: {}", eventId, attempt, e.getClass().getSimpleName());
                pause(waits[attempt - 1]);
            }
        }
    }

    private static AmqpRejectAndDontRequeueException deadLetter(String reason, UUID eventId, int attempts, String detail) {
        LOG.warn("Messaggio in DLQ: {}, evento {}, tentativi {}, {}", reason, eventId == null ? "non leggibile" : eventId, attempts, detail);
        return new AmqpRejectAndDontRequeueException(reason);
    }

    /** An interruption does not shorten the wait: giving up early would send a valid message to the dead letter queue. */
    private static void pause(long millis) {
        boolean interrupted = false;
        long end = System.nanoTime() + millis * 1_000_000;
        for (long left; (left = end - System.nanoTime()) > 0; ) {
            try { Thread.sleep(Math.max(1, left / 1_000_000)); } catch (InterruptedException e) { interrupted = true; }
        }
        if (interrupted) Thread.currentThread().interrupt();
    }
}
