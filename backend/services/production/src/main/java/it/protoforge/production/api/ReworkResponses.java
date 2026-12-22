package it.protoforge.production.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import it.protoforge.production.application.Reworks.QualityView;
import it.protoforge.production.domain.Outcomes;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Representations of contracts/rework/rework-v1.openapi.json. */
final class ReworkResponses {
    private ReworkResponses() {}

    // completedAt and defectCode are absent, not null, when they do not apply.
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Rework(UUID reworkId, int inspectionNumber, String status, Instant requestedAt, Instant completedAt) {}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record PieceOutcome(String pieceId, Outcomes.PieceStatus status, int inspectionNumber, Outcomes.Outcome outcome, String defectCode,
                        Instant inspectedAt, List<Rework> reworks) {}
    record WorkOrderQuality(UUID workOrderId, String workOrderCode, int quantity, boolean closable, Outcomes.Counts counts, List<PieceOutcome> pieces) {}

    static PieceOutcome piece(Outcomes.Piece p) {
        var last = p.last();
        return new PieceOutcome(p.pieceId(), p.status(), last.number(), last.outcome(), last.defectCode(), last.inspectedAt(), p.reworks().stream()
                .map(r -> new Rework(r.id(), r.inspectionNumber(), r.completed() ? "COMPLETED" : "REQUESTED", r.requestedAt(), r.completedAt())).toList());
    }
    static WorkOrderQuality quality(QualityView v) {
        return new WorkOrderQuality(v.order().id(), v.order().code(), v.order().quantity(), v.closable(), v.counts(),
                v.pieces().stream().map(ReworkResponses::piece).toList());
    }
}
