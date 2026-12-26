package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import it.protoforge.production.domain.Planning.*;
import it.protoforge.production.domain.WorkOrder;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;

/** Rules in isolation: compatibility, sequence, states, versions and precedence of the contract. */
class PlanningRulesTest {
    private static final Instant T = Instant.parse("2026-12-16T09:00:00Z");
    private static final UUID ORDER = UUID.randomUUID();
    private final Map<String, Machine> machines = Map.of(
            "MC-SAW-01", new Machine("MC-SAW-01", "Sega", List.of("CUT")),
            "MC-DRL-01", new Machine("MC-DRL-01", "Trapano", List.of("DRILL")),
            "MC-CNC-02", new Machine("MC-CNC-02", "CNC", List.of("DRILL", "MILL")));
    private final Map<String, Operator> operators = Map.of(
            "OP-01", new Operator("OP-01", "Uno", List.of("CUT", "DRILL")),
            "OP-02", new Operator("OP-02", "Due", List.of("CUT")),
            "OP-04", new Operator("OP-04", "Quattro", List.of("MILL")));
    private final Map<String, Holder> machineHolders = new HashMap<>();
    private final Map<String, Holder> operatorHolders = new HashMap<>();
    private final Set<String> stopped = new HashSet<>(Set.of("MC-CNC-02"));
    private final Context context = new Context() {
        public Optional<Machine> machine(String id) { return Optional.ofNullable(machines.get(id)); }
        public Optional<Operator> operator(String id) { return Optional.ofNullable(operators.get(id)); }
        public Availability availability(String id) { return stopped.contains(id) ? Availability.STOPPED : Availability.AVAILABLE; }
        public Optional<Holder> machineHolder(String id) { return Optional.ofNullable(machineHolders.get(id)); }
        public Optional<Holder> operatorHolder(String id) { return Optional.ofNullable(operatorHolders.get(id)); }
    };

    private static Plan plan(boolean reserved) {
        var order = new WorkOrder(ORDER, "PF-026", 20, "CREATED", T,
                new WorkOrder.Specification("SPEC-DEMO-026", 1, "t", "MAT-DEMO-AL", "x",
                        List.of(new WorkOrder.Operation(1, "CUT", "Taglio"), new WorkOrder.Operation(2, "DRILL", "Foratura"))),
                new WorkOrder.Quote("QUOTE-DEMO-026", "ACCEPTED", 20));
        return Plan.fromSnapshot(order, reserved);
    }
    private static Plan with(Plan p, Operation changed) {
        return new Plan(p.workOrderId(), p.workOrderCode(), p.quantity(), p.materialsReserved(), true,
                p.operations().stream().map(o -> o.sequence() == changed.sequence() ? changed : o).toList());
    }
    private Reason rejection(Runnable r) {
        try { r.run(); } catch (Rejected e) { return e.reason(); }
        throw new AssertionError("nessun rifiuto");
    }

    @Test
    void initialPlanFollowsTheSnapshot() {
        var p = plan(true);
        assertThat(p.nextSequence()).isEqualTo(1);
        assertThat(p.operations()).extracting(Operation::status).containsOnly(Status.UNASSIGNED);
        assertThat(p.operations()).extracting(Operation::version).containsOnly(0L);
        assertThat(rejection(() -> p.operation(3))).isEqualTo(Reason.OPERATION_NOT_FOUND);
    }

    @Test
    void precedenceOfAssignmentChecks() {
        var p = plan(true);
        // Reservation precedes sequence; sequence precedes references.
        assertThat(rejection(() -> plan(false).assign(2, "XX", "YY", context, T))).isEqualTo(Reason.MATERIALS_NOT_RESERVED);
        assertThat(rejection(() -> p.assign(2, "XX", "YY", context, T))).isEqualTo(Reason.OPERATION_OUT_OF_SEQUENCE);
        assertThat(rejection(() -> p.assign(1, "MC-XXX-99", "OP-99", context, T))).isEqualTo(Reason.MACHINE_NOT_FOUND);
        assertThat(rejection(() -> p.assign(1, "MC-DRL-01", "OP-99", context, T))).isEqualTo(Reason.OPERATOR_NOT_FOUND);
        assertThat(rejection(() -> p.assign(1, "MC-DRL-01", "OP-04", context, T))).isEqualTo(Reason.MACHINE_INCOMPATIBLE);
        assertThat(rejection(() -> p.assign(1, "MC-SAW-01", "OP-04", context, T))).isEqualTo(Reason.OPERATOR_NOT_QUALIFIED);
        // A stopped incompatible machine is first incompatible; stopped precedes busy.
        assertThat(rejection(() -> p.assign(1, "MC-CNC-02", "OP-02", context, T))).isEqualTo(Reason.MACHINE_INCOMPATIBLE);
        stopped.add("MC-SAW-01");
        machineHolders.put("MC-SAW-01", new Holder(UUID.randomUUID(), "PF-X", 1));
        assertThat(rejection(() -> p.assign(1, "MC-SAW-01", "OP-02", context, T))).isEqualTo(Reason.MACHINE_STOPPED);
        stopped.remove("MC-SAW-01");
        operatorHolders.put("OP-02", new Holder(UUID.randomUUID(), "PF-X", 1));
        assertThat(rejection(() -> p.assign(1, "MC-SAW-01", "OP-02", context, T))).isEqualTo(Reason.MACHINE_BUSY);
        machineHolders.clear();
        assertThat(rejection(() -> p.assign(1, "MC-SAW-01", "OP-02", context, T))).isEqualTo(Reason.OPERATOR_BUSY);
    }

    @Test
    void assignmentReassignmentAndCompletionVersions() {
        var p = plan(true);
        var first = p.assign(1, "MC-SAW-01", "OP-02", context, T);
        assertThat(first.changed()).isTrue();
        assertThat(first.operation().version()).isEqualTo(1);
        assertThat(first.operation().assignments()).hasSize(1);
        var assigned = with(p, first.operation());
        // The operation does not hold itself: keeping the machine and changing operator is allowed.
        machineHolders.put("MC-SAW-01", new Holder(ORDER, "PF-026", 1));
        operatorHolders.put("OP-02", new Holder(ORDER, "PF-026", 1));
        var same = assigned.assign(1, "MC-SAW-01", "OP-02", context, T.plusSeconds(1));
        assertThat(same.changed()).isFalse();
        assertThat(same.operation()).isEqualTo(first.operation());
        // Same pair precedes every other check, even if materials were no longer reserved.
        var unreserved = new Plan(ORDER, "PF-026", 20, false, true, assigned.operations());
        assertThat(unreserved.assign(1, "MC-SAW-01", "OP-02", context, T).changed()).isFalse();
        var second = assigned.assign(1, "MC-SAW-01", "OP-01", context, T.plusSeconds(2)).operation();
        assertThat(second.version()).isEqualTo(2);
        assertThat(second.assignments()).extracting(Assignment::operationVersion).containsExactly(1L, 2L);
        var reassigned = with(assigned, second);
        // A stopped machine refuses the completion and leaves the assignment; the missing assignment is reported first.
        stopped.add("MC-SAW-01");
        assertThat(rejection(() -> reassigned.complete(1, UUID.randomUUID(), context, T))).isEqualTo(Reason.MACHINE_STOPPED);
        assertThat(rejection(() -> reassigned.complete(2, UUID.randomUUID(), context, T))).isEqualTo(Reason.OPERATION_NOT_ASSIGNED);
        stopped.remove("MC-SAW-01");
        var completion = reassigned.complete(1, UUID.randomUUID(), context, T.plusSeconds(3));
        var done = completion.operation();
        assertThat(done.status()).isEqualTo(Status.COMPLETED);
        assertThat(done.version()).isEqualTo(3);
        assertThat(done.completion().operationVersion()).isEqualTo(3);
        assertThat(done.completion().operatorId()).isEqualTo("OP-01");
        var completed = with(reassigned, done);
        // The repetition of a completion precedes the availability of the machine.
        stopped.add("MC-SAW-01");
        var replay = completed.complete(1, UUID.randomUUID(), context, T.plusSeconds(9));
        assertThat(replay.changed()).isFalse();
        assertThat(replay.operation()).isEqualTo(done);
        assertThat(rejection(() -> completed.assign(1, "MC-SAW-01", "OP-02", context, T))).isEqualTo(Reason.OPERATION_ALREADY_COMPLETED);
        assertThat(completed.nextSequence()).isEqualTo(2);
        assertThat(rejection(() -> completed.complete(2, UUID.randomUUID(), context, T))).isEqualTo(Reason.OPERATION_NOT_ASSIGNED);
        machineHolders.clear(); operatorHolders.clear();
        assertThat(completed.assign(2, "MC-DRL-01", "OP-01", context, T).operation().version()).isEqualTo(1);
    }
}
