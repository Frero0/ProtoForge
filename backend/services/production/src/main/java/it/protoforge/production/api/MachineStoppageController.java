package it.protoforge.production.api;

import it.protoforge.production.application.StoppedMachines;
import it.protoforge.production.application.StoppedMachines.Affected;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@PreAuthorize("hasRole('production')")
public class MachineStoppageController {
    // Representations of contracts/machine-stoppages/machine-stoppages-v1.openapi.json. Null fields are always present.
    record MachineStoppages(List<MachineStoppage> machineStoppages) {}
    record MachineStoppage(String machineId, String machineName, String reason, Instant stoppedAt, AffectedOperation affectedOperation) {}
    record AffectedOperation(UUID workOrderId, String workOrderCode, int sequence, String operationCode, long operationVersion,
                             String operatorId, List<AlternativeMachine> alternativeMachines) {}
    record AlternativeMachine(String machineId, String machineName) {}

    private final StoppedMachines machines;
    public MachineStoppageController(StoppedMachines machines) { this.machines = machines; }

    @GetMapping("/api/production/machine-stoppages")
    MachineStoppages list() {
        return new MachineStoppages(machines.list().stream().map(s -> new MachineStoppage(s.machine().id(), s.machine().name(),
                s.stoppage().reason(), s.stoppage().at(), affected(s.affected()))).toList());
    }

    private static AffectedOperation affected(Affected a) {
        if (a == null) return null;
        var op = a.operation();
        return new AffectedOperation(op.holder().workOrderId(), op.holder().workOrderCode(), op.holder().sequence(), op.operationCode(),
                op.version(), op.operatorId(), a.alternatives().stream().map(m -> new AlternativeMachine(m.id(), m.name())).toList());
    }
}
