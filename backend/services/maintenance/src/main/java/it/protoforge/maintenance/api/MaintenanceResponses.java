package it.protoforge.maintenance.api;

import it.protoforge.maintenance.application.Stoppages.History;
import it.protoforge.maintenance.application.Stoppages.MachineView;
import it.protoforge.maintenance.domain.Stopping;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Responses of the Maintenance contract. Null fields are always present. */
final class MaintenanceResponses {
    private MaintenanceResponses() {}

    enum Status { AVAILABLE, STOPPED }
    record Machines(List<MachineStatus> machines) {}
    record MachineStatus(String machineId, String machineName, Status status, Stoppage openStoppage, Integer nextStoppageNumber) {}
    record StoppageHistory(String machineId, String machineName, Status status, Integer nextStoppageNumber, List<Stoppage> stoppages) {}
    record Stoppage(String machineId, int number, UUID stoppageId, Stopping.StoppageReason reason, String description,
                    Instant stoppedAt, Restoration restoration) {}
    record Restoration(String workPerformed, Instant restoredAt) {}

    static Machines machines(List<MachineView> views) {
        return new Machines(views.stream().map(v -> new MachineStatus(v.machine().id(), v.machine().name(), status(v),
                v.open() == null ? null : stoppage(v.open()), v.nextNumber())).toList());
    }
    static StoppageHistory history(History h) {
        var v = h.machine();
        return new StoppageHistory(v.machine().id(), v.machine().name(), status(v), v.nextNumber(),
                h.stoppages().stream().map(MaintenanceResponses::stoppage).toList());
    }
    static Stoppage stoppage(Stopping.Stoppage s) {
        var r = s.restoration();
        return new Stoppage(s.machineId(), s.number(), s.id(), s.report().reason(), s.report().description(), s.stoppedAt(),
                r == null ? null : new Restoration(r.workPerformed(), r.restoredAt()));
    }
    private static Status status(MachineView v) { return v.open() == null ? Status.AVAILABLE : Status.STOPPED; }
}
