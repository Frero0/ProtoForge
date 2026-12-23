package it.protoforge.maintenance.infrastructure.messaging;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Publishes messages and tells which ones the broker took in charge and routed to a queue. */
@Component
public class EventPublisher {
    public record Outgoing(UUID eventId, String eventType, String body) {}

    static final String EXCHANGE = "protoforge.events";
    private final RabbitTemplate rabbit;
    private final Duration confirmTimeout;
    public EventPublisher(RabbitTemplate rabbit, @Value("${events.relay.confirm-millis}") long confirmMillis) {
        this.rabbit = rabbit; this.confirmTimeout = Duration.ofMillis(confirmMillis);
    }

    /** One entry per event, in order: null if published, otherwise the reason of the failure. */
    public List<String> publish(List<Outgoing> events) {
        var sent = new ArrayList<CorrelationData>();
        String broken = null;
        for (var event : events) {
            var correlation = new CorrelationData(event.eventId().toString());
            if (broken == null) {
                try {
                    rabbit.send(EXCHANGE, event.eventType(), MessageBuilder.withBody(event.body().getBytes(StandardCharsets.UTF_8))
                            .setContentType("application/json").setMessageId(event.eventId().toString()).setType(event.eventType())
                            .setDeliveryMode(MessageDeliveryMode.PERSISTENT).build(), correlation);
                } catch (AmqpException e) {
                    broken = "broker non raggiungibile: " + e.getClass().getSimpleName();
                }
            }
            sent.add(broken == null ? correlation : null);
        }
        long deadline = System.nanoTime() + confirmTimeout.toNanos();
        var results = new ArrayList<String>();
        for (var correlation : sent) results.add(correlation == null ? broken : outcome(correlation, deadline));
        return results;
    }

    private static String outcome(CorrelationData correlation, long deadline) {
        try {
            var confirm = correlation.getFuture().get(Math.max(0, deadline - System.nanoTime()), TimeUnit.NANOSECONDS);
            if (!confirm.ack()) return "rifiutato dal broker: " + confirm.reason();
            // For an unroutable message the return arrives before a positive confirmation.
            var returned = correlation.getReturned();
            return returned == null ? null : "restituito senza coda di destinazione: " + returned.getReplyText();
        } catch (TimeoutException | ExecutionException e) {
            return "nessuna conferma dal broker";
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return "relay interrotto";
        }
    }
}
