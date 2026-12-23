package it.protoforge.production.application;

import it.protoforge.production.domain.MachineStoppages.State;
import it.protoforge.production.domain.Planning.*;
import it.protoforge.production.domain.WorkOrder;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("hasRole('production')")
public class WorkPlanning {
    public record MachineView(Machine machine, Availability availability, Holder holder) {}
    public record OperatorView(Operator operator, Holder holder) {}
    public record Resources(List<MachineView> machines, List<OperatorView> operators) {}

    private final PlanStore store;
    private final ResourceCatalog catalog;
    private final MachineStates states;
    private final EventOutbox outbox;
    public WorkPlanning(PlanStore store, ResourceCatalog catalog, MachineStates states, EventOutbox outbox) {
        this.store = store; this.catalog = catalog; this.states = states; this.outbox = outbox;
    }

    // Reads use several queries: REPEATABLE READ gives them one PostgreSQL snapshot, taken at the first query,
    // so a command committed in between is either entirely visible or not at all. No lock is taken and,
    // the transaction being read-only, there is no serialization failure to retry.
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Resources resources() {
        var machines = store.machineHolders();
        var operators = store.operatorHolders();
        var known = states.known();
        return new Resources(
                catalog.machines().stream().map(m -> new MachineView(m, availability(known.get(m.id())), machines.get(m.id()))).toList(),
                catalog.operators().stream().map(o -> new OperatorView(o, operators.get(o.id()))).toList());
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Plan plan(UUID orderId) {
        return plan(store.find(orderId).orElseThrow(() -> new Rejected(Reason.ORDER_NOT_FOUND)));
    }

    @Transactional
    public Operation assign(UUID orderId, int sequence, String machineId, String operatorId) {
        return assign(orderId, sequence, null, machineId, operatorId);
    }

    /** The expected version is the one the client has read, null when it asks for no check; it is compared under the order lock. */
    @Transactional
    public Operation assign(UUID orderId, int sequence, Long expectedVersion, String machineId, String operatorId) {
        var plan = locked(orderId);
        var outcome = plan.assign(sequence, expectedVersion, machineId, operatorId, context(), now());
        if (outcome.changed()) persist(plan, outcome.operation());
        return outcome.operation();
    }

    @Transactional
    public Operation complete(UUID orderId, int sequence) { return complete(orderId, sequence, null); }

    @Transactional
    public Operation complete(UUID orderId, int sequence, Long expectedVersion) {
        var plan = locked(orderId);
        var outcome = plan.complete(sequence, expectedVersion, UUID.randomUUID(), context(), now());
        // ADR-0008: the fact and its event are saved together; a repetition without effect has no event.
        if (outcome.changed()) {
            store.save(orderId, outcome.operation());
            outbox.append(ProductionEvents.operationCompleted(UUID.randomUUID(), plan, outcome.operation()));
        }
        return outcome.operation();
    }

    private Plan locked(UUID orderId) {
        return plan(store.lock(orderId).orElseThrow(() -> new Rejected(Reason.ORDER_NOT_FOUND)));
    }

    // Rows exist for all operations or for none: they are created together by the first assignment.
    private Plan plan(WorkOrder order) {
        boolean reserved = store.materialsReserved(order.id());
        var rows = store.operations(order);
        if (rows.isEmpty()) return Plan.fromSnapshot(order, reserved);
        return new Plan(order.id(), order.code(), order.quantity(), reserved, true, rows);
    }

    private void persist(Plan plan, Operation changed) {
        if (plan.persisted()) store.save(plan.workOrderId(), changed);
        else store.create(plan, changed);
    }

    // ADR-0009 §9: the order first, then one machine, then the rows of the plan. The rules ask for the availability only
    // after the machine is known to the registry.
    private Context context() {
        return new Context() {
            public Optional<Machine> machine(String id) { return catalog.machines().stream().filter(m -> m.id().equals(id)).findFirst(); }
            public Optional<Operator> operator(String id) { return catalog.operators().stream().filter(o -> o.id().equals(id)).findFirst(); }
            public Availability availability(String machineId) { return WorkPlanning.availability(states.lockForCommand(machineId)); }
            public Optional<Holder> machineHolder(String machineId) { return store.machineHolder(machineId); }
            public Optional<Holder> operatorHolder(String operatorId) { return store.operatorHolder(operatorId); }
        };
    }

    /** No event received from Maintenance means an available machine. */
    private static Availability availability(State state) { return state != null && state.stopped() ? Availability.STOPPED : Availability.AVAILABLE; }

    private static Instant now() { return Instant.now().truncatedTo(ChronoUnit.MICROS); }
}
