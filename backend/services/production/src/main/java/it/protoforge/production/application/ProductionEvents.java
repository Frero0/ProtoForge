package it.protoforge.production.application;

import it.protoforge.production.domain.Planning.Operation;
import it.protoforge.production.domain.Planning.Plan;
import it.protoforge.production.domain.Planning.Status;
import it.protoforge.production.domain.Outcomes.Rework;
import it.protoforge.production.domain.WorkOrder;
import java.time.Instant;
import java.util.UUID;

/** Events published by Production, with the field names of contracts/events. */
public final class ProductionEvents {
    private ProductionEvents() {}

    public record Event(UUID eventId, String eventType, int eventVersion, Instant occurredAt, String producer,
                        String aggregateType, String aggregateId, long aggregateVersion, UUID correlationId, Object payload) {}

    public record OperationCompleted(UUID workOrderId, String workOrderCode, int quantity, int sequence, String operationCode,
                                     UUID completionId, long operationVersion, Instant completedAt, String machineId,
                                     String operatorId, boolean lastOperation) {}

    public record ReworkCompleted(UUID workOrderId, String workOrderCode, String pieceId, UUID reworkId,
                                  int inspectionNumber, Instant completedAt) {}

    /** The plan is the one read before the completion: the operation is the last if every other one is completed. */
    public static Event operationCompleted(UUID eventId, Plan plan, Operation completed) {
        var c = completed.completion();
        boolean last = plan.operations().stream()
                .allMatch(o -> o.sequence() == completed.sequence() || o.status() == Status.COMPLETED);
        // The aggregate is the operation, not the order: each operation counts its own versions.
        return event(eventId, "production.operation-completed", c.completedAt(), "work-operation",
                plan.workOrderId() + ":" + completed.sequence(), c.operationVersion(), plan.workOrderId(),
                new OperationCompleted(plan.workOrderId(), plan.workOrderCode(), plan.quantity(), completed.sequence(), completed.code(),
                        c.completionId(), c.operationVersion(), c.completedAt(), c.machineId(), c.operatorId(), last));
    }

    /** The aggregate is the rework of the piece: its version is the number of the rejected inspection. */
    public static Event reworkCompleted(UUID eventId, WorkOrder order, String pieceId, Rework r) {
        return event(eventId, "production.rework-completed", r.completedAt(), "piece-rework", pieceId, r.inspectionNumber(), order.id(),
                new ReworkCompleted(order.id(), order.code(), pieceId, r.id(), r.inspectionNumber(), r.completedAt()));
    }

    private static Event event(UUID eventId, String type, Instant occurredAt, String aggregateType, String aggregateId,
                               long aggregateVersion, UUID workOrderId, Object payload) {
        return new Event(eventId, type, 1, occurredAt, "production", aggregateType, aggregateId, aggregateVersion, workOrderId, payload);
    }
}
