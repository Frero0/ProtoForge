package it.protoforge.quality.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import it.protoforge.quality.application.Inspections.LotView;
import it.protoforge.quality.application.QualityStore.FinishedLot;
import it.protoforge.quality.application.QualityStore.LotCounts;
import it.protoforge.quality.application.QualityStore.PieceSummary;
import it.protoforge.quality.domain.Inspecting;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Responses of the contracts of Quality. */
final class QualityResponses {
    private QualityResponses() {}

    record OpenLots(List<OpenLot> lots) {}
    record OpenLot(UUID workOrderId, String workOrderCode, int quantity, Instant openedAt, Inspecting.Counts counts, String lotUrl) {}
    record FinishedLots(List<FinishedLotItem> lots) {}
    record FinishedLotItem(UUID workOrderId, String workOrderCode, int quantity, Instant openedAt, Instant finishedAt, String lotUrl, String reportUrl) {}
    record Lot(UUID workOrderId, String workOrderCode, int quantity, Instant openedAt, String firstPieceId, String lastPieceId,
               Inspecting.Counts counts, List<PieceSummary> pieces) {}
    record Piece(String pieceId, UUID workOrderId, Inspecting.PieceStatus status, Integer nextInspectionNumber, List<Inspection> inspections) {}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Inspection(int inspectionNumber, UUID inspectionId, Inspecting.Outcome outcome, String defectCode, String notes, Instant inspectedAt) {}

    static OpenLots openLots(List<LotCounts> lots) {
        return new OpenLots(lots.stream().map(l -> new OpenLot(l.lot().workOrderId(), l.lot().workOrderCode(), l.lot().quantity(),
                l.lot().openedAt(), l.counts(), "/api/quality/work-orders/" + l.lot().workOrderId() + "/lot")).toList());
    }
    static FinishedLots finishedLots(List<FinishedLot> lots) {
        return new FinishedLots(lots.stream().map(l -> {
            String order = "/api/quality/work-orders/" + l.lot().workOrderId();
            return new FinishedLotItem(l.lot().workOrderId(), l.lot().workOrderCode(), l.lot().quantity(), l.lot().openedAt(), l.finishedAt(),
                    order + "/lot", order + "/inspection-report");
        }).toList());
    }
    static Lot lot(LotView v) {
        var l = v.lot();
        return new Lot(l.workOrderId(), l.workOrderCode(), l.quantity(), l.openedAt(), l.pieceId(1), l.pieceId(l.quantity()), v.counts(), v.pieces());
    }
    static Piece piece(Inspecting.Piece p) {
        return new Piece(p.pieceId(), p.workOrderId(), p.status(), p.nextNumber(), p.inspections().stream()
                .map(i -> new Inspection(i.number(), i.id(), i.report().outcome(), i.report().defectCode(), i.report().notes(), i.inspectedAt())).toList());
    }
}
