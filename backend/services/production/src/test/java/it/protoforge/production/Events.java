package it.protoforge.production;

import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** Orders of the event dataset and messages of Quality built from its examples, validated against the AsyncAPI. */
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

    static ObjectNode inspection(UUID order, String code, String pieceId, int number, String defect) {
        var event = copy(example(defect == null ? "p001Accepted" : "p020Rejected"));
        String at = Instant.parse("2026-12-17T08:00:00Z").plusSeconds(number).toString();
        event.put("aggregateId", pieceId).put("aggregateVersion", number).put("correlationId", order.toString()).put("occurredAt", at);
        var payload = (ObjectNode) event.get("payload");
        payload.put("workOrderId", order.toString()).put("workOrderCode", code).put("pieceId", pieceId)
                .put("inspectionId", UUID.randomUUID().toString()).put("inspectionNumber", number).put("inspectedAt", at);
        if (defect != null) payload.put("defectCode", defect);
        return event;
    }
    static byte[] bytes(JsonNode event) { return MAPPER.writeValueAsBytes(event); }

    /** The two orders of the dataset, with no outcome received and nothing to publish. */
    static void isolate(JdbcTemplate jdbc) {
        for (String table : new String[] {"piece_reworks", "inspection_outcomes", "inspected_pieces", "inbox_events", "outbox_events"}) jdbc.execute("DELETE FROM " + table);
        String order = "INSERT INTO work_orders VALUES (?,?,?,'CREATED',now(),'SPEC-DEMO-026',1,'t','MAT-DEMO-AL','x','QUOTE-DEMO-026','ACCEPTED',?) ON CONFLICT DO NOTHING";
        jdbc.update(order, PF026, "PF-026", 20, 20);
        jdbc.update(order, PFD005, "PF-DEMO-005", 5, 5);
        jdbc.update("INSERT INTO work_order_operations VALUES (?,1,'MILL','Fresatura') ON CONFLICT DO NOTHING", PFD005);
        jdbc.update("INSERT INTO work_order_operations VALUES (?,1,'CUT','Taglio'),(?,2,'DRILL','Foratura') ON CONFLICT DO NOTHING", PF026, PF026);
    }
}
