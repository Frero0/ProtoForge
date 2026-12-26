package it.protoforge.production.application;

import it.protoforge.production.domain.Outcomes.Inspection;
import java.time.Instant;
import java.util.UUID;

/** Events received from Quality and Maintenance: only the fields the contract defines, already checked one by one. */
public final class IncomingEvents {
    private IncomingEvents() {}

    public record Incoming<F>(UUID eventId, String eventType, Instant occurredAt, String aggregateId, long aggregateVersion,
                           UUID correlationId, F fact) {}
    public record InspectionRecorded(UUID workOrderId, String workOrderCode, String pieceId, Inspection inspection) {}

    /** Outcome of a processed message; every one of them is acknowledged. */
    public enum Result { APPLIED, DUPLICATE, SUPERSEDED, ALREADY_APPLIED }

    /** Repeating the message would not change the outcome: it goes to the dead letter queue at once. */
    public static final class Unprocessable extends RuntimeException {
        public enum Cause { MALFORMED, UNSUPPORTED_VERSION, INCONSISTENT_FACT }
        private final Cause reason;
        private final UUID eventId;
        public Unprocessable(Cause reason, UUID eventId, String detail) {
            super(detail, null, false, false);
            this.reason = reason; this.eventId = eventId;
        }
        public Cause reason() { return reason; }
        public UUID eventId() { return eventId; }
    }
}
