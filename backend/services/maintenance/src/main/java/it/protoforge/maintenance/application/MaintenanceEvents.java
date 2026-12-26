package it.protoforge.maintenance.application;

import it.protoforge.maintenance.domain.Stopping.Stoppage;
import java.time.Instant;
import java.util.UUID;

/** Events published by Maintenance, with the field names of contracts/events. Free texts stay in Maintenance. */
public final class MaintenanceEvents {
    private MaintenanceEvents() {}

    public record Event(UUID eventId, String eventType, int eventVersion, Instant occurredAt, String producer,
                        String aggregateType, String aggregateId, long aggregateVersion, UUID correlationId, Object payload) {}

    public record MachineStopped(String machineId, UUID stoppageId, int stoppageNumber, String reason, Instant stoppedAt) {}
    public record MachineRestored(String machineId, UUID stoppageId, int stoppageNumber, Instant restoredAt) {}

    /** Stoppage n is version 2n-1 of the machine and its restoration 2n: one order for both facts. */
    public static Event machineStopped(UUID eventId, Stoppage s) {
        return new Event(eventId, "maintenance.machine-stopped", 1, s.stoppedAt(), "maintenance", "machine", s.machineId(),
                2L * s.number() - 1, s.id(), new MachineStopped(s.machineId(), s.id(), s.number(), s.report().reason().name(), s.stoppedAt()));
    }

    public static Event machineRestored(UUID eventId, Stoppage s) {
        var at = s.restoration().restoredAt();
        return new Event(eventId, "maintenance.machine-restored", 1, at, "maintenance", "machine", s.machineId(),
                2L * s.number(), s.id(), new MachineRestored(s.machineId(), s.id(), s.number(), at));
    }
}
