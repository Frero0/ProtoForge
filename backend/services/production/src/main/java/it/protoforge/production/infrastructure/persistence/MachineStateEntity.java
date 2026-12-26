package it.protoforge.production.infrastructure.persistence;

import it.protoforge.production.domain.MachineStoppages.*;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name = "machine_states")
class MachineStateEntity {
    @Id @Column(name = "machine_id", length = 32) String machineId;
    @Column(nullable = false) long version;
    @Column(name = "stoppage_id") UUID stoppageId;
    @Column(length = 32) String reason;
    @Column(name = "stopped_at") Instant stoppedAt;
    @Column(name = "restored_at") Instant restoredAt;
    protected MachineStateEntity() {}

    State toDomain() {
        if (version == 0) return State.initial(machineId);
        // Stoppage n is version 2n-1 and its restoration 2n.
        int number = Math.toIntExact((version + 1) / 2);
        return State.after(version % 2 == 1 ? new Stopped(machineId, stoppageId, number, reason, stoppedAt)
                : new Restored(machineId, stoppageId, number, restoredAt));
    }
    void apply(State state) {
        version = state.version(); stoppageId = state.last().stoppageId();
        reason = state.last() instanceof Stopped s ? s.reason() : null;
        stoppedAt = state.last() instanceof Stopped s ? s.at() : null;
        restoredAt = state.last() instanceof Restored r ? r.at() : null;
    }
}
