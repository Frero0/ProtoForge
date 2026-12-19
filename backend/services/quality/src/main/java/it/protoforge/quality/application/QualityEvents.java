package it.protoforge.quality.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import it.protoforge.quality.domain.Inspecting.Inspection;
import it.protoforge.quality.domain.Inspecting.Lot;
import java.time.Instant;
import java.util.UUID;

/** Event published by Quality, with the field names of contracts/events. */
public final class QualityEvents {
    private QualityEvents() {}

    public record Event(UUID eventId, String eventType, int eventVersion, Instant occurredAt, String producer,
                        String aggregateType, String aggregateId, long aggregateVersion, UUID correlationId, Object payload) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record InspectionRecorded(UUID workOrderId, String workOrderCode, String pieceId, UUID inspectionId,
                                     int inspectionNumber, String outcome, String defectCode, Instant inspectedAt) {}

    /** The notes stay in Quality. */
    public static Event inspectionRecorded(UUID eventId, Lot lot, String pieceId, Inspection inspection) {
        return new Event(eventId, "quality.inspection-recorded", 1, inspection.inspectedAt(), "quality", "piece", pieceId,
                inspection.number(), lot.workOrderId(),
                new InspectionRecorded(lot.workOrderId(), lot.workOrderCode(), pieceId, inspection.id(), inspection.number(),
                        inspection.report().outcome().name(), inspection.report().defectCode(), inspection.inspectedAt()));
    }
}
