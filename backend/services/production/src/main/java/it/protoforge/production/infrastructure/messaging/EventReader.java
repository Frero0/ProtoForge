package it.protoforge.production.infrastructure.messaging;

import it.protoforge.production.application.IncomingEvents.*;
import it.protoforge.production.application.IncomingEvents.Unprocessable.Cause;
import it.protoforge.production.domain.MachineStoppages.*;
import it.protoforge.production.domain.Outcomes.Inspection;
import it.protoforge.production.domain.Outcomes.Outcome;
import java.math.BigDecimal;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reads a message in the order of the contract: JSON, type and version first; the other fields only if the version is
 * supported. Unknown fields are ignored, known fields must respect the published format. A type is known for one queue:
 * an event of Quality in the queue of Maintenance is malformed.
 */
@Component
public class EventReader {
    static final String INSPECTED = "quality.inspection-recorded", STOPPED = "maintenance.machine-stopped", RESTORED = "maintenance.machine-restored";
    private static final String UUID_FORM = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
    private static final String CODE = "[A-Z0-9][A-Z0-9-]{0,31}", PIECE = CODE + "-P[0-9]{3,10}", UPPER_SNAKE = "[A-Z][A-Z0-9_]{0,31}";
    private final JsonMapper mapper;
    public EventReader(JsonMapper mapper) { this.mapper = mapper; }

    /** Message of the queue production.quality-events. */
    public Incoming<InspectionRecorded> read(byte[] body) { return fields(body, Set.of(INSPECTED)).inspection(); }
    /** Message of the queue production.maintenance-events. */
    public Incoming<Fact> readMachine(byte[] body) { return fields(body, Set.of(STOPPED, RESTORED)).machine(); }

    private Fields fields(byte[] body, Set<String> types) {
        JsonNode json;
        try { json = mapper.readTree(body); } catch (JacksonException e) { throw malformed(null, "JSON"); }
        if (json == null || !json.isObject()) throw malformed(null, "JSON");
        UUID id = readableId(json);
        var type = json.get("eventType");
        if (type == null || !type.isString() || !types.contains(type.asString())) throw malformed(id, "eventType");
        var version = json.get("eventVersion");
        if (version == null || !integer(version)) throw malformed(id, "eventVersion");
        if (version.decimalValue().compareTo(BigDecimal.ONE) != 0) throw new Unprocessable(Cause.UNSUPPORTED_VERSION, id, "eventVersion");
        return new Fields(json, id);
    }

    private static UUID readableId(JsonNode json) {
        var id = json.get("eventId");
        return id != null && id.isString() && id.asString().matches(UUID_FORM) ? UUID.fromString(id.asString()) : null;
    }
    private static boolean integer(JsonNode n) { return n.isNumber() && n.decimalValue().stripTrailingZeros().scale() <= 0; }
    private static Unprocessable malformed(UUID id, String field) { return new Unprocessable(Cause.MALFORMED, id, field); }

    private record Fields(JsonNode json, UUID id) {
        Incoming<InspectionRecorded> inspection() {
            var payload = payload("quality", "piece");
            return new Incoming<>(uuid(json, "eventId"), INSPECTED, instant(json, "occurredAt"), text(json, "aggregateId", PIECE),
                    integer(json, "aggregateVersion", 1, Long.MAX_VALUE), uuid(json, "correlationId"), inspected(payload));
        }
        Incoming<Fact> machine() {
            var p = payload("maintenance", "machine");
            String type = json.get("eventType").asString(), machine = text(p, "machineId", CODE);
            var stoppage = uuid(p, "stoppageId");
            int number = int32(p, "stoppageNumber");
            Fact fact = type.equals(STOPPED) ? new Stopped(machine, stoppage, number, text(p, "reason", UPPER_SNAKE), instant(p, "stoppedAt"))
                    : new Restored(machine, stoppage, number, instant(p, "restoredAt"));
            return new Incoming<>(uuid(json, "eventId"), type, instant(json, "occurredAt"), text(json, "aggregateId", CODE),
                    integer(json, "aggregateVersion", 1, Long.MAX_VALUE), uuid(json, "correlationId"), fact);
        }
        JsonNode payload(String producer, String aggregateType) {
            constant(json, "producer", producer);
            constant(json, "aggregateType", aggregateType);
            var payload = json.get("payload");
            if (payload == null || !payload.isObject()) throw malformed(id, "payload");
            return payload;
        }
        InspectionRecorded inspected(JsonNode p) {
            var outcome = Outcome.valueOf(text(p, "outcome", "ACCEPTED|REJECTED"));
            if (outcome == Outcome.ACCEPTED && p.has("defectCode")) throw malformed(id, "defectCode");
            return new InspectionRecorded(uuid(p, "workOrderId"), text(p, "workOrderCode", CODE), text(p, "pieceId", PIECE),
                    new Inspection(uuid(p, "inspectionId"), int32(p, "inspectionNumber"), outcome,
                            outcome == Outcome.REJECTED ? text(p, "defectCode", UPPER_SNAKE) : null, instant(p, "inspectedAt")));
        }

        String text(JsonNode parent, String field, String form) {
            var n = parent.get(field);
            if (n == null || !n.isString() || !n.asString().matches(form)) throw malformed(id, field);
            return n.asString();
        }
        void constant(JsonNode parent, String field, String value) {
            var n = parent.get(field);
            if (n == null || !n.isString() || !n.asString().equals(value)) throw malformed(id, field);
        }
        UUID uuid(JsonNode parent, String field) { return UUID.fromString(text(parent, field, UUID_FORM)); }
        /** Compared and saved with the precision of the database, which is the one the producers use. */
        Instant instant(JsonNode parent, String field) {
            try { return Instant.parse(text(parent, field, "[0-9T:.-]+Z")).truncatedTo(ChronoUnit.MICROS); }
            catch (DateTimeException e) { throw malformed(id, field); }
        }
        long integer(JsonNode parent, String field, long min, long max) {
            var n = parent.get(field);
            if (n == null || !EventReader.integer(n) || n.decimalValue().compareTo(BigDecimal.valueOf(min)) < 0
                    || n.decimalValue().compareTo(BigDecimal.valueOf(max)) > 0) throw malformed(id, field);
            return n.decimalValue().longValueExact();
        }
        int int32(JsonNode parent, String field) { return (int) integer(parent, field, 1, Integer.MAX_VALUE); }
    }
}
