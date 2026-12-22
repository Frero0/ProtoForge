package it.protoforge.production.infrastructure.persistence;

import it.protoforge.production.domain.Outcomes.*;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name = "inspected_pieces")
class InspectedPieceEntity {
    @Id @Column(name = "piece_id", length = 44) String pieceId;
    @Column(name = "work_order_id", nullable = false) UUID workOrderId;
    @Column(name = "piece_number", nullable = false) int number;
    protected InspectedPieceEntity() {}
}

@Entity @Table(name = "inspection_outcomes")
class OutcomeEntity {
    @Id @Column(name = "inspection_id") UUID id;
    @Column(name = "piece_id", nullable = false, length = 44) String pieceId;
    @Column(name = "inspection_number", nullable = false) int number;
    @Column(nullable = false, length = 8) String outcome;
    @Column(name = "defect_code", length = 32) String defectCode;
    @Column(name = "inspected_at", nullable = false) Instant inspectedAt;
    protected OutcomeEntity() {}
    OutcomeEntity(String pieceId, Inspection i) {
        id = i.id(); this.pieceId = pieceId; number = i.number(); outcome = i.outcome().name(); defectCode = i.defectCode(); inspectedAt = i.inspectedAt();
    }
    Inspection toDomain() { return new Inspection(id, number, Outcome.valueOf(outcome), defectCode, inspectedAt); }
}

@Entity @Table(name = "piece_reworks")
class PieceReworkEntity {
    @Id @Column(name = "rework_id") UUID id;
    @Column(name = "piece_id", nullable = false, length = 44) String pieceId;
    @Column(name = "inspection_number", nullable = false) int inspectionNumber;
    @Column(name = "requested_at", nullable = false) Instant requestedAt;
    @Column(name = "completed_at") Instant completedAt;
    protected PieceReworkEntity() {}
    PieceReworkEntity(String pieceId, Rework r) {
        id = r.id(); this.pieceId = pieceId; inspectionNumber = r.inspectionNumber(); requestedAt = r.requestedAt(); completedAt = r.completedAt();
    }
    Rework toDomain() { return new Rework(id, inspectionNumber, requestedAt, completedAt); }
}
