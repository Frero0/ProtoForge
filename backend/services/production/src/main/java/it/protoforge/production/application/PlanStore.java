package it.protoforge.production.application;

import it.protoforge.production.domain.Planning.*;
import it.protoforge.production.domain.WorkOrder;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public interface PlanStore {
    /** Reads the order and takes the same row lock used by the reservation release. */
    Optional<WorkOrder> lock(UUID orderId);
    Optional<WorkOrder> find(UUID orderId);
    /** Persisted rows with history and completion, in snapshot order; empty before the first assignment. */
    List<Operation> operations(WorkOrder order);
    boolean materialsReserved(UUID orderId);
    Optional<Holder> machineHolder(String machineId);
    Optional<Holder> operatorHolder(String operatorId);
    Map<String, Holder> machineHolders();
    Map<String, Holder> operatorHolders();
    /** The assigned operation of each machine that has one. */
    Map<String, AssignedOperation> assignedOperations();
    /** Creates every row of the plan; the changed operation is saved with its new state. */
    void create(Plan plan, Operation changed);
    /** Saves a new assignment or a completion; a busy resource becomes a MACHINE_BUSY/OPERATOR_BUSY rejection. */
    void save(UUID orderId, Operation changed);
}
