package it.protoforge.production.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Work plan of an order (TSK-09, ADR-0007). Pure rules: no Spring, no persistence. */
public final class Planning {
    private Planning() {}

    public enum Status { UNASSIGNED, ASSIGNED, COMPLETED }
    public enum Availability { AVAILABLE, STOPPED }

    /** Stable codes of the contract; the API maps them to HTTP statuses. */
    public enum Reason {
        ORDER_NOT_FOUND, OPERATION_NOT_FOUND, OPERATION_ALREADY_COMPLETED, MATERIALS_NOT_RESERVED,
        OPERATION_OUT_OF_SEQUENCE, MACHINE_NOT_FOUND, OPERATOR_NOT_FOUND, MACHINE_INCOMPATIBLE,
        OPERATOR_NOT_QUALIFIED, MACHINE_STOPPED, MACHINE_BUSY, OPERATOR_BUSY, OPERATION_NOT_ASSIGNED,
        OPERATION_CHANGED
    }

    public static final class Rejected extends RuntimeException {
        private final Reason reason;
        public Rejected(Reason reason) { super(reason.name(), null, false, false); this.reason = reason; }
        public Reason reason() { return reason; }
    }

    public record Machine(String id, String name, List<String> operationCodes) {
        public Machine { operationCodes = List.copyOf(operationCodes); }
    }
    public record Operator(String id, String name, List<String> qualifiedCodes) {
        public Operator { qualifiedCodes = List.copyOf(qualifiedCodes); }
    }
    /** The operation currently holding a machine or an operator. */
    public record Holder(UUID workOrderId, String workOrderCode, int sequence) {}
    /** The assigned operation of a machine, with what a person needs to plan it again. */
    public record AssignedOperation(Holder holder, String operationCode, long version, String operatorId) {}
    public record Assignment(String machineId, String operatorId, Instant assignedAt, long operationVersion) {}
    public record Completion(UUID completionId, Instant completedAt, long operationVersion, String machineId, String operatorId) {}

    public record Operation(int sequence, String code, String description, Status status, long version,
                            List<Assignment> assignments, Completion completion) {
        public Operation { assignments = List.copyOf(assignments); }
        public static Operation unassigned(WorkOrder.Operation o) {
            return new Operation(o.sequence(), o.code(), o.description(), Status.UNASSIGNED, 0, List.of(), null);
        }
        public Assignment current() { return assignments.isEmpty() ? null : assignments.getLast(); }
    }

    /** What the rules need from outside the plan, read under the order lock. The availability also locks the machine. */
    public interface Context {
        Optional<Machine> machine(String id);
        Optional<Operator> operator(String id);
        Availability availability(String machineId);
        Optional<Holder> machineHolder(String machineId);
        Optional<Holder> operatorHolder(String operatorId);
    }

    /** Result of a command: changed is false for a repetition without effect. */
    public record Outcome(Operation operation, boolean changed) {}

    public record Plan(UUID workOrderId, String workOrderCode, int quantity, boolean materialsReserved,
                       boolean persisted, List<Operation> operations) {
        public Plan { operations = List.copyOf(operations); }

        /** Plan derived from the saved snapshot, before any row exists. */
        public static Plan fromSnapshot(WorkOrder order, boolean materialsReserved) {
            return new Plan(order.id(), order.code(), order.quantity(), materialsReserved, false,
                    order.specification().operations().stream().map(Operation::unassigned).toList());
        }

        public Integer nextSequence() {
            return operations.stream().filter(o -> o.status() != Status.COMPLETED)
                    .map(Operation::sequence).findFirst().orElse(null);
        }

        public Operation operation(int sequence) {
            return operations.stream().filter(o -> o.sequence() == sequence).findFirst()
                    .orElseThrow(() -> new Rejected(Reason.OPERATION_NOT_FOUND));
        }

        public Outcome assign(int sequence, String machineId, String operatorId, Context context, Instant now) {
            return assign(sequence, null, machineId, operatorId, context, now);
        }

        /** Checks in the precedence order of the contract; the first failing check wins. A null expected version means no check. */
        public Outcome assign(int sequence, Long expectedVersion, String machineId, String operatorId, Context context, Instant now) {
            var op = operation(sequence);
            if (op.status() == Status.COMPLETED) throw new Rejected(Reason.OPERATION_ALREADY_COMPLETED);
            var current = op.current();
            if (op.status() == Status.ASSIGNED && current.machineId().equals(machineId)
                    && current.operatorId().equals(operatorId)) return new Outcome(op, false);
            unchangedSince(expectedVersion, op);
            if (!materialsReserved) throw new Rejected(Reason.MATERIALS_NOT_RESERVED);
            if (!Integer.valueOf(sequence).equals(nextSequence())) throw new Rejected(Reason.OPERATION_OUT_OF_SEQUENCE);
            var machine = context.machine(machineId).orElseThrow(() -> new Rejected(Reason.MACHINE_NOT_FOUND));
            var operator = context.operator(operatorId).orElseThrow(() -> new Rejected(Reason.OPERATOR_NOT_FOUND));
            if (!machine.operationCodes().contains(op.code())) throw new Rejected(Reason.MACHINE_INCOMPATIBLE);
            if (!operator.qualifiedCodes().contains(op.code())) throw new Rejected(Reason.OPERATOR_NOT_QUALIFIED);
            if (context.availability(machineId) == Availability.STOPPED) throw new Rejected(Reason.MACHINE_STOPPED);
            if (context.machineHolder(machineId).filter(h -> !holds(h, sequence)).isPresent()) throw new Rejected(Reason.MACHINE_BUSY);
            if (context.operatorHolder(operatorId).filter(h -> !holds(h, sequence)).isPresent()) throw new Rejected(Reason.OPERATOR_BUSY);
            long version = op.version() + 1;
            var history = new ArrayList<>(op.assignments());
            history.add(new Assignment(machineId, operatorId, now, version));
            return new Outcome(new Operation(op.sequence(), op.code(), op.description(), Status.ASSIGNED, version, history, null), true);
        }

        public Outcome complete(int sequence, UUID completionId, Context context, Instant now) {
            return complete(sequence, null, completionId, context, now);
        }

        /** Idempotent by state: a completed operation returns its saved completion. */
        public Outcome complete(int sequence, Long expectedVersion, UUID completionId, Context context, Instant now) {
            var op = operation(sequence);
            if (op.status() == Status.COMPLETED) return new Outcome(op, false);
            unchangedSince(expectedVersion, op);
            if (op.status() == Status.UNASSIGNED) throw new Rejected(Reason.OPERATION_NOT_ASSIGNED);
            var current = op.current();
            if (context.availability(current.machineId()) == Availability.STOPPED) throw new Rejected(Reason.MACHINE_STOPPED);
            long version = op.version() + 1;
            var completion = new Completion(completionId, now, version, current.machineId(), current.operatorId());
            return new Outcome(new Operation(op.sequence(), op.code(), op.description(), Status.COMPLETED, version,
                    op.assignments(), completion), true);
        }

        private static void unchangedSince(Long expectedVersion, Operation op) {
            if (expectedVersion != null && expectedVersion != op.version()) throw new Rejected(Reason.OPERATION_CHANGED);
        }

        private boolean holds(Holder holder, int sequence) {
            return holder.workOrderId().equals(workOrderId) && holder.sequence() == sequence;
        }
    }
}
