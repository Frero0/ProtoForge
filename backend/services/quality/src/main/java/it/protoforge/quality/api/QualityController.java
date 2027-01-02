package it.protoforge.quality.api;

import it.protoforge.quality.application.InspectionReports;
import it.protoforge.quality.application.Inspections;
import it.protoforge.quality.application.OrderSpecifications;
import it.protoforge.quality.application.SpecificationGateway.OrderSpecification;
import it.protoforge.quality.domain.Inspecting.Outcome;
import it.protoforge.quality.domain.Inspecting.Report;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/quality")
@PreAuthorize("hasRole('quality')")
public class QualityController {
    private static final Set<String> DEFECTS = Set.of("DIMENSION_OUT_OF_TOLERANCE", "SURFACE_DEFECT", "DRILLING_MISALIGNED", "MATERIAL_DEFECT", "OTHER");
    private static final Set<String> FIELDS = Set.of("outcome", "defectCode", "notes");
    private final Inspections inspections;
    private final OrderSpecifications specifications;
    private final InspectionReports reports;
    public QualityController(Inspections inspections, OrderSpecifications specifications, InspectionReports reports) {
        this.inspections = inspections; this.specifications = specifications; this.reports = reports;
    }

    @GetMapping("/lots")
    public QualityResponses.OpenLots openLots() { return QualityResponses.openLots(inspections.openLots()); }

    @GetMapping("/finished-lots")
    public QualityResponses.FinishedLots finishedLots() { return QualityResponses.finishedLots(reports.finishedLots()); }

    @GetMapping("/work-orders/{orderId}/lot")
    public QualityResponses.Lot lot(@PathVariable String orderId) { return QualityResponses.lot(inspections.lot(uuid(orderId))); }

    @GetMapping("/work-orders/{orderId}/pieces/{pieceId}")
    public QualityResponses.Piece piece(@PathVariable String orderId, @PathVariable String pieceId) {
        return QualityResponses.piece(inspections.piece(uuid(orderId), pieceId(pieceId)));
    }

    @GetMapping("/work-orders/{orderId}/specification")
    public OrderSpecification specification(@PathVariable String orderId) { return specifications.read(uuid(orderId)); }

    /** The code of an order has only capital letters, digits and hyphens: it is always a valid file name. */
    @GetMapping("/work-orders/{orderId}/inspection-report")
    public ResponseEntity<byte[]> report(@PathVariable String orderId) {
        var report = reports.report(uuid(orderId));
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("rapporto-collaudo-" + report.workOrderCode() + ".pdf").build().toString())
                .body(report.pdf());
    }

    @PutMapping(value = "/work-orders/{orderId}/pieces/{pieceId}/inspections/{inspectionNumber}", consumes = "application/json")
    public ResponseEntity<QualityResponses.Piece> inspect(@PathVariable String orderId, @PathVariable String pieceId,
                                                          @PathVariable String inspectionNumber, @RequestBody JsonNode body) {
        var result = inspections.inspect(uuid(orderId), pieceId(pieceId), number(inspectionNumber), report(body));
        return ResponseEntity.status(result.recorded() ? 201 : 200).body(QualityResponses.piece(result.piece()));
    }

    // Exact formats of the contract: no trimming, case changes or numeric coercion.
    private static UUID uuid(String value) {
        if (!value.matches("[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}")) throw new QualityErrors.Invalid();
        return UUID.fromString(value);
    }
    private static String pieceId(String value) {
        if (!value.matches("[A-Z0-9][A-Z0-9-]{0,31}-P[0-9]{3,10}")) throw new QualityErrors.Invalid();
        return value;
    }
    private static int number(String value) {
        if (!value.matches("[1-9][0-9]{0,9}") || Long.parseLong(value) > Integer.MAX_VALUE) throw new QualityErrors.Invalid();
        return Integer.parseInt(value);
    }
    private static Report report(JsonNode body) {
        if (body == null || !body.isObject() || !FIELDS.containsAll(body.propertyNames())) throw new QualityErrors.Invalid();
        String outcome = text(body, "outcome"), defect = text(body, "defectCode"), notes = text(body, "notes");
        if (outcome == null || !Set.of("ACCEPTED", "REJECTED").contains(outcome)) throw new QualityErrors.Invalid();
        if (outcome.equals("REJECTED") ? defect == null || !DEFECTS.contains(defect) : defect != null) throw new QualityErrors.Invalid();
        if (notes != null && !storable(notes)) throw new QualityErrors.Invalid();
        return new Report(Outcome.valueOf(outcome), defect, notes);
    }
    /** Absent is null; present but not a string, JSON null included, is invalid. */
    private static String text(JsonNode body, String field) {
        var value = body.get(field);
        if (value == null) return null;
        if (!value.isString()) throw new QualityErrors.Invalid();
        return value.asString();
    }
    /** 1 to 500 characters; NUL and unpaired surrogates are not text that PostgreSQL can save. */
    private static boolean storable(String notes) {
        int length = notes.codePointCount(0, notes.length());
        return length >= 1 && length <= 500 && notes.codePoints().noneMatch(c -> c == 0 || (c >= 0xD800 && c <= 0xDFFF));
    }
}
