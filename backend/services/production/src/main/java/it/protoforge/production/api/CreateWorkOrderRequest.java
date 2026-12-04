package it.protoforge.production.api;

import it.protoforge.production.application.CreateOrder;
import it.protoforge.production.application.OrderFailure;
import tools.jackson.databind.JsonNode;

// Validate JSON types before conversion: no scalar coercion, trimming or case changes.
record CreateWorkOrderRequest(String code, int quantity, String specificationId,
                              int specificationRevision, String quoteId) {
    static CreateWorkOrderRequest parse(JsonNode node) {
        if (node == null || !node.isObject() || node.size() != 5) throw invalid();
        return new CreateWorkOrderRequest(text(node, "code", 32), positiveInt(node, "quantity"),
                text(node, "specificationId", 64), positiveInt(node, "specificationRevision"), text(node, "quoteId", 64));
    }
    private static String text(JsonNode node, String field, int max) {
        var value = node.get(field);
        if (value == null || !value.isTextual()) throw invalid();
        String s = value.asString();
        if (s.length() > max || !s.matches("[A-Z0-9][A-Z0-9-]*")) throw invalid();
        return s;
    }
    private static int positiveInt(JsonNode node, String field) {
        var value = node.get(field);
        if (value == null || !value.isIntegralNumber() || !value.canConvertToInt() || value.asInt() < 1) throw invalid();
        return value.asInt();
    }
    static OrderFailure invalid() { return new OrderFailure(OrderFailure.Reason.VALIDATION); }
    CreateOrder command() { return new CreateOrder(code, quantity, specificationId, specificationRevision, quoteId); }
}
