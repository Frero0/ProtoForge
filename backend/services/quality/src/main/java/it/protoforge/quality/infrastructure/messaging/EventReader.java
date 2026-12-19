package it.protoforge.quality.infrastructure.messaging;

import it.protoforge.quality.application.IncomingEvents.*;
import it.protoforge.quality.application.IncomingEvents.Unprocessable.Cause;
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
 * supported. Unknown fields are ignored, known fields must respect the published format.
 */
@Component
public class EventReader {
    static final String COMPLETED = "production.operation-completed", REWORKED = "production.rework-completed";
    private static final String UUID_FORM = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
    private static final String CODE = "[A-Z0-9][A-Z0-9-]{0,31}";
    private final JsonMapper mapper;
    public EventReader(JsonMapper mapper) { this.mapper = mapper; }

    public Incoming read(byte[] body) {
        JsonNode json;
        try { json = mapper.readTree(body); } catch (JacksonException e) { throw malformed(null, "JSON"); }
        if (json == null || !json.isObject()) throw malformed(null, "JSON");
        UUID id = readableId(json);
        var type = json.get("eventType");
        if (type == null || !type.isString() || !Set.of(COMPLETED, REWORKED).contains(type.asString())) throw malformed(id, "eventType");
        var version = json.get("eventVersion");
        if (version == null || !integer(version)) throw malformed(id, "eventVersion");
        if (version.decimalValue().compareTo(BigDecimal.ONE) != 0) throw new Unprocessable(Cause.UNSUPPORTED_VERSION, id, "eventVersion");
        return new Fields(json, id).event(type.asString());
    }

    private static UUID readableId(JsonNode json) {
        var id = json.get("eventId");
        return id != null && id.isString() && id.asString().matches(UUID_FORM) ? UUID.fromString(id.asString()) : null;
    }
    private static boolean integer(JsonNode n) { return n.isNumber() && n.decimalValue().stripTrailingZeros().scale() <= 0; }
    private static Unprocessable malformed(UUID id, String field) { return new Unprocessable(Cause.MALFORMED, id, field); }

    private record Fields(JsonNode json, UUID id) {
        Incoming event(String type) {
            boolean completed = type.equals(COMPLETED);
            constant(json, "producer", "production");
            constant(json, "aggregateType", completed ? "work-operation" : "piece-rework");
            var payload = json.get("payload");
            if (payload == null || !payload.isObject()) throw malformed(id, "payload");
            return new Incoming(uuid(json, "eventId"), type, instant(json, "occurredAt"),
                    text(json, "aggregateId", completed ? UUID_FORM + ":[1-9][0-9]{0,9}" : CODE + "-P[0-9]{3,10}"),
                    integer(json, "aggregateVersion", 1, Long.MAX_VALUE), uuid(json, "correlationId"),
                    completed ? completed(payload) : reworked(payload));
        }
        OperationCompleted completed(JsonNode p) {
            return new OperationCompleted(uuid(p, "workOrderId"), text(p, "workOrderCode", CODE), int32(p, "quantity"), int32(p, "sequence"),
                    text(p, "operationCode", "(?s).{1,64}"), uuid(p, "completionId"), integer(p, "operationVersion", 2, Long.MAX_VALUE),
                    instant(p, "completedAt"), text(p, "machineId", CODE), text(p, "operatorId", CODE), bool(p, "lastOperation"));
        }
        ReworkCompleted reworked(JsonNode p) {
            return new ReworkCompleted(uuid(p, "workOrderId"), text(p, "workOrderCode", CODE), text(p, "pieceId", CODE + "-P[0-9]{3,10}"),
                    uuid(p, "reworkId"), int32(p, "inspectionNumber"), instant(p, "completedAt"));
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
        boolean bool(JsonNode parent, String field) {
            var n = parent.get(field);
            if (n == null || !n.isBoolean()) throw malformed(id, field);
            return n.asBoolean();
        }
    }
}
