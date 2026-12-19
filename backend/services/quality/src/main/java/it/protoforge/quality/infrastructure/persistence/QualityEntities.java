package it.protoforge.quality.infrastructure.persistence;

import it.protoforge.quality.application.IncomingEvents.OperationCompleted;
import it.protoforge.quality.application.IncomingEvents.ReworkCompleted;
import it.protoforge.quality.domain.Inspecting.*;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name = "operation_completions")
class CompletionEntity {
    @Id @Column(name = "completion_id") UUID id;
    @Column(name = "work_order_id", nullable = false) UUID workOrderId;
    @Column(nullable = false) int sequence;
    @Column(name = "work_order_code", nullable = false, length = 32) String workOrderCode;
    @Column(nullable = false) int quantity;
    @Column(name = "operation_code", nullable = false, length = 64) String operationCode;
    @Column(name = "operation_version", nullable = false) long operationVersion;
    @Column(name = "completed_at", nullable = false) Instant completedAt;
    @Column(name = "machine_id", nullable = false, length = 32) String machineId;
    @Column(name = "operator_id", nullable = false, length = 32) String operatorId;
    @Column(name = "last_operation", nullable = false) boolean lastOperation;
    protected CompletionEntity() {}
    CompletionEntity(OperationCompleted c) {
        id = c.completionId(); workOrderId = c.workOrderId(); sequence = c.sequence(); workOrderCode = c.workOrderCode();
        quantity = c.quantity(); operationCode = c.operationCode(); operationVersion = c.operationVersion();
        completedAt = c.completedAt(); machineId = c.machineId(); operatorId = c.operatorId(); lastOperation = c.lastOperation();
    }
    OperationCompleted toFact() {
        return new OperationCompleted(workOrderId, workOrderCode, quantity, sequence, operationCode, id, operationVersion,
                completedAt, machineId, operatorId, lastOperation);
    }
}

@Entity @Table(name = "lots")
class LotEntity {
    @Id @Column(name = "work_order_id") UUID workOrderId;
    @Column(name = "work_order_code", nullable = false, length = 32) String workOrderCode;
    @Column(nullable = false) int quantity;
    @Column(name = "opened_at", nullable = false) Instant openedAt;
    protected LotEntity() {}
    LotEntity(Lot l) { workOrderId = l.workOrderId(); workOrderCode = l.workOrderCode(); quantity = l.quantity(); openedAt = l.openedAt(); }
    Lot toDomain() { return new Lot(workOrderId, workOrderCode, quantity, openedAt); }
}

@Entity @Table(name = "pieces")
class PieceEntity {
    @Id @Column(name = "piece_id", length = 44) String pieceId;
    @Column(name = "work_order_id", nullable = false) UUID workOrderId;
    @Column(name = "piece_number", nullable = false) int number;
    @Column(nullable = false, length = 24) String status;
    @Column(name = "inspection_count", nullable = false) int inspectionCount;
    protected PieceEntity() {}
}

@Entity @Table(name = "inspections")
class InspectionEntity {
    @Id @Column(name = "inspection_id") UUID id;
    @Column(name = "piece_id", nullable = false, length = 44) String pieceId;
    @Column(name = "inspection_number", nullable = false) int number;
    @Column(nullable = false, length = 8) String outcome;
    @Column(name = "defect_code", length = 32) String defectCode;
    @Column(length = 500) String notes;
    @Column(name = "inspected_at", nullable = false) Instant inspectedAt;
    protected InspectionEntity() {}
    InspectionEntity(String pieceId, Inspection i) {
        id = i.id(); this.pieceId = pieceId; number = i.number(); outcome = i.report().outcome().name();
        defectCode = i.report().defectCode(); notes = i.report().notes(); inspectedAt = i.inspectedAt();
    }
    Inspection toDomain() { return new Inspection(number, id, new Report(Outcome.valueOf(outcome), defectCode, notes), inspectedAt); }
}

@Entity @Table(name = "completed_reworks")
class ReworkEntity {
    @Id @Column(name = "rework_id") UUID id;
    @Column(name = "piece_id", nullable = false, length = 44) String pieceId;
    @Column(name = "inspection_number", nullable = false) int inspectionNumber;
    @Column(name = "completed_at", nullable = false) Instant completedAt;
    protected ReworkEntity() {}
    ReworkEntity(ReworkCompleted r) { id = r.reworkId(); pieceId = r.pieceId(); inspectionNumber = r.inspectionNumber(); completedAt = r.completedAt(); }
}
