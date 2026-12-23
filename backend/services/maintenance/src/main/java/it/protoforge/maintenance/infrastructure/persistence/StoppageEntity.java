package it.protoforge.maintenance.infrastructure.persistence;

import it.protoforge.maintenance.domain.Stopping.*;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name = "stoppages")
class StoppageEntity {
    @Id @Column(name = "stoppage_id") UUID id;
    @Column(name = "machine_id", nullable = false, length = 32) String machineId;
    @Column(name = "stoppage_number", nullable = false) int number;
    @Column(nullable = false, length = 32) String reason;
    @Column(nullable = false, length = 500) String description;
    @Column(name = "stopped_at", nullable = false) Instant stoppedAt;
    @Column(name = "work_performed", length = 500) String workPerformed;
    @Column(name = "restored_at") Instant restoredAt;
    protected StoppageEntity() {}
    StoppageEntity(Stoppage s) {
        id = s.id(); machineId = s.machineId(); number = s.number(); reason = s.report().reason().name();
        description = s.report().description(); stoppedAt = s.stoppedAt();
    }
    Stoppage toDomain() {
        return new Stoppage(machineId, number, id, new Report(StoppageReason.valueOf(reason), description), stoppedAt,
                restoredAt == null ? null : new Restoration(workPerformed, restoredAt));
    }
}
