package it.protoforge.production.infrastructure.persistence;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity @Table(name = "work_plan_operations") @IdClass(PlanOperationEntity.Key.class)
class PlanOperationEntity {
    @Id @Column(name = "work_order_id") UUID orderId;
    @Id @Column(name = "sequence") int sequence;
    @Column(nullable = false, length = 16) String status;
    @Column(nullable = false) long version;
    @Column(name = "machine_id", length = 32) String machineId;
    @Column(name = "operator_id", length = 32) String operatorId;
    protected PlanOperationEntity() {}
    PlanOperationEntity(UUID orderId, int sequence) { this.orderId = orderId; this.sequence = sequence; }
    static class Key implements Serializable {
        UUID orderId; int sequence;
        @Override public boolean equals(Object o) { return o instanceof Key k && k.sequence == sequence && Objects.equals(k.orderId, orderId); }
        @Override public int hashCode() { return Objects.hash(orderId, sequence); }
    }
}

@Entity @Table(name = "work_plan_assignments") @IdClass(PlanAssignmentEntity.Key.class)
class PlanAssignmentEntity {
    @Id @Column(name = "work_order_id") UUID orderId;
    @Id @Column(name = "sequence") int sequence;
    @Id @Column(name = "operation_version") long operationVersion;
    @Column(name = "machine_id", nullable = false, length = 32) String machineId;
    @Column(name = "operator_id", nullable = false, length = 32) String operatorId;
    @Column(name = "assigned_at", nullable = false) Instant assignedAt;
    protected PlanAssignmentEntity() {}
    static class Key implements Serializable {
        UUID orderId; int sequence; long operationVersion;
        @Override public boolean equals(Object o) { return o instanceof Key k && k.sequence == sequence && k.operationVersion == operationVersion && Objects.equals(k.orderId, orderId); }
        @Override public int hashCode() { return Objects.hash(orderId, sequence, operationVersion); }
    }
}

@Entity @Table(name = "work_plan_completions")
class PlanCompletionEntity {
    @Id UUID id;
    @Column(name = "work_order_id", nullable = false) UUID orderId;
    @Column(name = "sequence", nullable = false) int sequence;
    @Column(name = "operation_version", nullable = false) long operationVersion;
    @Column(name = "machine_id", nullable = false, length = 32) String machineId;
    @Column(name = "operator_id", nullable = false, length = 32) String operatorId;
    @Column(name = "completed_at", nullable = false) Instant completedAt;
    protected PlanCompletionEntity() {}
}
