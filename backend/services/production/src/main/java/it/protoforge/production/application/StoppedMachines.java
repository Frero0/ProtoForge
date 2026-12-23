package it.protoforge.production.application;

import it.protoforge.production.domain.MachineStoppages.Stopped;
import it.protoforge.production.domain.Planning.AssignedOperation;
import it.protoforge.production.domain.Planning.Machine;
import java.util.Comparator;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** Stopped machines known to Production, each with the operation to plan again. The person decides: nothing is saved here. */
@Service
@PreAuthorize("hasRole('production')")
public class StoppedMachines {
    /** alternatives: compatible machines, neither stopped nor holding an operation. An aid to the choice, not a reservation. */
    public record Affected(AssignedOperation operation, List<Machine> alternatives) {}
    /** affected is null when no operation is assigned to the machine. */
    public record StoppedMachine(Machine machine, Stopped stoppage, Affected affected) {}

    private final ResourceCatalog catalog;
    private final MachineStates states;
    private final PlanStore plans;
    public StoppedMachines(ResourceCatalog catalog, MachineStates states, PlanStore plans) { this.catalog = catalog; this.states = states; this.plans = plans; }

    // Two queries on one PostgreSQL snapshot, as the reads of the plan: a concurrent command or event is visible entirely or not at all.
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<StoppedMachine> list() {
        var known = states.known();
        var assigned = plans.assignedOperations();
        var free = catalog.machines().stream().filter(m -> !assigned.containsKey(m.id()) && !(known.containsKey(m.id()) && known.get(m.id()).stopped())).toList();
        return catalog.machines().stream().filter(m -> known.containsKey(m.id()) && known.get(m.id()).last() instanceof Stopped)
                .map(m -> new StoppedMachine(m, (Stopped) known.get(m.id()).last(), affected(assigned.get(m.id()), free)))
                .sorted(Comparator.comparing((StoppedMachine s) -> s.stoppage().at()).thenComparing(s -> s.machine().id())).toList();
    }

    private static Affected affected(AssignedOperation operation, List<Machine> free) {
        return operation == null ? null
                : new Affected(operation, free.stream().filter(m -> m.operationCodes().contains(operation.operationCode())).toList());
    }
}
