package it.protoforge.production.api;

import it.protoforge.production.application.Reworks;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/production/work-orders/{orderId}")
@PreAuthorize("hasRole('production')")
public class ReworkController {
    private static final String REWORK = "/pieces/{pieceId}/reworks/{inspectionNumber}";
    private final Reworks reworks;
    public ReworkController(Reworks reworks) { this.reworks = reworks; }

    @GetMapping("/quality")
    public ReworkResponses.WorkOrderQuality quality(@PathVariable String orderId) { return ReworkResponses.quality(reworks.quality(uuid(orderId))); }

    @PutMapping(value = REWORK, consumes = "application/json")
    public ResponseEntity<ReworkResponses.PieceOutcome> request(@PathVariable String orderId, @PathVariable String pieceId,
                                                                 @PathVariable String inspectionNumber, @RequestBody JsonNode body) {
        empty(body);
        var result = reworks.request(uuid(orderId), pieceId(pieceId), number(inspectionNumber));
        return ResponseEntity.status(result.changed() == null ? 200 : 201).body(ReworkResponses.piece(result.piece()));
    }

    @PostMapping(value = REWORK + "/completion", consumes = "application/json")
    public ReworkResponses.PieceOutcome complete(@PathVariable String orderId, @PathVariable String pieceId,
                                                 @PathVariable String inspectionNumber, @RequestBody JsonNode body) {
        empty(body);
        return ReworkResponses.piece(reworks.complete(uuid(orderId), pieceId(pieceId), number(inspectionNumber)).piece());
    }

    // Exact formats of the contract: no trimming, case changes or numeric coercion.
    private static UUID uuid(String value) {
        if (!value.matches("[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}")) throw new ReworkErrors.Invalid();
        return UUID.fromString(value);
    }
    private static String pieceId(String value) {
        if (!value.matches("[A-Z0-9][A-Z0-9-]{0,31}-P[0-9]{3,10}")) throw new ReworkErrors.Invalid();
        return value;
    }
    private static int number(String value) {
        if (!value.matches("[1-9][0-9]{0,9}") || Long.parseLong(value) > Integer.MAX_VALUE) throw new ReworkErrors.Invalid();
        return Integer.parseInt(value);
    }
    private static void empty(JsonNode body) {
        if (body == null || !body.isObject() || !body.isEmpty()) throw new ReworkErrors.Invalid();
    }
}
