package it.protoforge.maintenance.api;

import it.protoforge.maintenance.application.Stoppages;
import it.protoforge.maintenance.domain.Stopping.Report;
import it.protoforge.maintenance.domain.Stopping.Result;
import it.protoforge.maintenance.domain.Stopping.StoppageReason;
import java.util.Set;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/maintenance/machines")
@PreAuthorize("hasRole('maintenance')")
public class MaintenanceController {
    private static final Set<String> REASONS = Set.of("BREAKDOWN", "PLANNED_MAINTENANCE", "OTHER");
    private final Stoppages stoppages;
    public MaintenanceController(Stoppages stoppages) { this.stoppages = stoppages; }

    @GetMapping
    public MaintenanceResponses.Machines machines() { return MaintenanceResponses.machines(stoppages.machines()); }

    @GetMapping("/{machineId}/stoppages")
    public MaintenanceResponses.StoppageHistory history(@PathVariable String machineId) {
        return MaintenanceResponses.history(stoppages.history(machine(machineId)));
    }

    @PutMapping(value = "/{machineId}/stoppages/{number}", consumes = "application/json")
    public ResponseEntity<MaintenanceResponses.Stoppage> stop(@PathVariable String machineId, @PathVariable String number, @RequestBody JsonNode body) {
        fields(body, Set.of("reason", "description"));
        String reason = string(body, "reason");
        if (!REASONS.contains(reason)) throw new MaintenanceErrors.Invalid();
        return response(stoppages.stop(machine(machineId), number(number), new Report(StoppageReason.valueOf(reason), text(body, "description"))));
    }

    @PutMapping(value = "/{machineId}/stoppages/{number}/restoration", consumes = "application/json")
    public ResponseEntity<MaintenanceResponses.Stoppage> restore(@PathVariable String machineId, @PathVariable String number, @RequestBody JsonNode body) {
        fields(body, Set.of("workPerformed"));
        return response(stoppages.restore(machine(machineId), number(number), text(body, "workPerformed")));
    }

    private static ResponseEntity<MaintenanceResponses.Stoppage> response(Result result) {
        return ResponseEntity.status(result.recorded() ? 201 : 200).body(MaintenanceResponses.stoppage(result.stoppage()));
    }

    // Exact formats of the contract: no trimming, case changes or numeric coercion.
    private static String machine(String value) {
        if (!value.matches("[A-Z0-9][A-Z0-9-]{0,31}")) throw new MaintenanceErrors.Invalid();
        return value;
    }
    private static int number(String value) {
        if (!value.matches("[1-9][0-9]{0,9}") || Long.parseLong(value) > Integer.MAX_VALUE) throw new MaintenanceErrors.Invalid();
        return Integer.parseInt(value);
    }
    /** Exactly these fields: every one is required and none can be added. */
    private static void fields(JsonNode body, Set<String> names) {
        if (body == null || !body.isObject() || !names.equals(Set.copyOf(body.propertyNames()))) throw new MaintenanceErrors.Invalid();
    }
    private static String string(JsonNode body, String field) {
        if (!body.get(field).isString()) throw new MaintenanceErrors.Invalid();
        return body.get(field).asString();
    }
    /**
     * 1 to 500 Unicode characters, at least one other than space, tab and line ends. NUL and unpaired surrogates, which
     * the schema of the contract cannot exclude, are not text that PostgreSQL can save.
     */
    private static String text(JsonNode body, String field) {
        String value = string(body, field);
        if (value.codePointCount(0, value.length()) > 500 || value.codePoints().allMatch(c -> c == ' ' || c == '\t' || c == '\r' || c == '\n')
                || value.codePoints().anyMatch(c -> c == 0 || (c >= 0xD800 && c <= 0xDFFF))) throw new MaintenanceErrors.Invalid();
        return value;
    }
}
