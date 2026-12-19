package it.protoforge.quality;

import java.time.Instant;
import java.util.UUID;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** Messages of Production built from the dataset examples, which are validated against the AsyncAPI. */
final class Events {
    static final JsonMapper MAPPER = JsonMapper.builder().build();
    static final JsonNode DATA = read("contracts/events/events-demo-data.json");
    static final UUID PFD005 = order("PFD005"), PF026 = order("PF026");
    private Events() {}

    static JsonNode read(String path) { return MAPPER.readTree(ContractSchema.ROOT.resolve(path).toFile()); }
    private static UUID order(String alias) { return UUID.fromString(DATA.at("/aliases/" + alias + "/workOrderId").asString()); }

    static ObjectNode example(String name) { return (ObjectNode) DATA.at("/examples/" + name).deepCopy(); }
    /** The same fact under a new eventId. */
    static ObjectNode copy(ObjectNode event) { var c = event.deepCopy(); c.put("eventId", UUID.randomUUID().toString()); return c; }

    static ObjectNode rework(UUID order, String code, String pieceId, int rejectedNumber) {
        var event = copy(example("p020ReworkCompleted"));
        String at = Instant.parse("2026-12-17T14:00:00Z").plusSeconds(rejectedNumber).toString();
        event.put("aggregateId", pieceId).put("aggregateVersion", rejectedNumber).put("correlationId", order.toString()).put("occurredAt", at);
        ((ObjectNode) event.get("payload")).put("workOrderId", order.toString()).put("workOrderCode", code).put("pieceId", pieceId)
                .put("reworkId", UUID.randomUUID().toString()).put("inspectionNumber", rejectedNumber).put("completedAt", at);
        return event;
    }
    static byte[] bytes(JsonNode event) { return MAPPER.writeValueAsBytes(event); }
}
