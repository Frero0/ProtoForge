package it.protoforge.production.api;

import it.protoforge.production.application.WorkPlanning;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/production")
@PreAuthorize("hasRole('production')")
public class WorkPlanController {
    private static final String OPERATION = "/work-orders/{orderId}/work-plan/operations/{sequence}";
    private final WorkPlanning planning;
    public WorkPlanController(WorkPlanning planning) { this.planning = planning; }

    @GetMapping("/resources")
    public WorkPlanResponses.WorkResources resources() {
        return WorkPlanResponses.resources(planning.resources());
    }

    @GetMapping("/work-orders/{orderId}/work-plan")
    public WorkPlanResponses.WorkPlan plan(@PathVariable String orderId) {
        return WorkPlanResponses.plan(planning.plan(uuid(orderId)));
    }

    @PutMapping(value = OPERATION + "/assignment", consumes = "application/json")
    public WorkPlanResponses.WorkOperation assign(@PathVariable String orderId, @PathVariable String sequence,
                                                  @RequestHeader HttpHeaders headers, @RequestBody JsonNode body) {
        var order = uuid(orderId);
        int seq = sequence(sequence);
        var expected = expectedVersion(headers);
        if (body == null || !body.isObject() || body.size() != 2) throw new WorkPlanErrors.Invalid();
        return WorkPlanResponses.operation(planning.assign(order, seq, expected, resource(body, "machineId"), resource(body, "operatorId")));
    }

    @PostMapping(value = OPERATION + "/completion", consumes = "application/json")
    public WorkPlanResponses.WorkOperation complete(@PathVariable String orderId, @PathVariable String sequence,
                                                    @RequestHeader HttpHeaders headers, @RequestBody JsonNode body) {
        var order = uuid(orderId);
        int seq = sequence(sequence);
        var expected = expectedVersion(headers);
        if (body == null || !body.isObject() || !body.isEmpty()) throw new WorkPlanErrors.Invalid();
        return WorkPlanResponses.operation(planning.complete(order, seq, expected));
    }

    // Exact formats of the contract: no trimming, case changes or numeric coercion.
    private static UUID uuid(String value) {
        if (!value.matches("[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}")) throw new WorkPlanErrors.Invalid();
        return UUID.fromString(value);
    }
    private static int sequence(String value) {
        if (!value.matches("[1-9][0-9]{0,9}") || Long.parseLong(value) > Integer.MAX_VALUE) throw new WorkPlanErrors.Invalid();
        return Integer.parseInt(value);
    }
    /** One quoted version, or null without the header: *, lists, weak values and repeated headers are not in the contract. */
    private static Long expectedVersion(HttpHeaders headers) {
        var values = headers.getOrEmpty(HttpHeaders.IF_MATCH);
        if (values.isEmpty()) return null;
        if (values.size() > 1 || !values.getFirst().matches("\"(0|[1-9][0-9]{0,18})\"")) throw new WorkPlanErrors.Invalid();
        try { return Long.parseLong(values.getFirst().substring(1, values.getFirst().length() - 1)); }
        catch (NumberFormatException e) { throw new WorkPlanErrors.Invalid(); }  // 19 digits beyond the largest version
    }
    private static String resource(JsonNode body, String field) {
        var value = body.get(field);
        if (value == null || !value.isTextual() || !value.asString().matches("[A-Z0-9][A-Z0-9-]{0,31}")) throw new WorkPlanErrors.Invalid();
        return value.asString();
    }
}
