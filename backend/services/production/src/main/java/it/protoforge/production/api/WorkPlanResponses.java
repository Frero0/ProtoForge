package it.protoforge.production.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import it.protoforge.production.application.WorkPlanning;
import it.protoforge.production.domain.Planning;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Representations of contracts/work-planning/work-planning-v1.openapi.json. */
final class WorkPlanResponses {
    private WorkPlanResponses() {}

    record AssignmentRecord(String machineId, String operatorId, Instant assignedAt, long operationVersion) {}
    record Completion(UUID completionId, Instant completedAt, long operationVersion, String machineId, String operatorId) {}
    // completion is absent, not null, until the operation is completed.
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record WorkOperation(int sequence, String code, String description, String status, long version,
                         List<AssignmentRecord> assignments, Completion completion) {}
    record WorkPlan(UUID workOrderId, String workOrderCode, int quantity, boolean materialsReserved,
                    Integer nextSequence, List<WorkOperation> operations) {}
    record CurrentAssignment(UUID workOrderId, String workOrderCode, int sequence) {}
    record Machine(String id, String name, List<String> operationCodes, String availability, CurrentAssignment currentAssignment) {}
    record Operator(String id, String name, List<String> qualifiedCodes, CurrentAssignment currentAssignment) {}
    record WorkResources(List<Machine> machines, List<Operator> operators) {}

    static WorkOperation operation(Planning.Operation o) {
        var c = o.completion();
        return new WorkOperation(o.sequence(), o.code(), o.description(), o.status().name(), o.version(),
                o.assignments().stream().map(a -> new AssignmentRecord(a.machineId(), a.operatorId(), a.assignedAt(), a.operationVersion())).toList(),
                c == null ? null : new Completion(c.completionId(), c.completedAt(), c.operationVersion(), c.machineId(), c.operatorId()));
    }

    static WorkPlan plan(Planning.Plan p) {
        return new WorkPlan(p.workOrderId(), p.workOrderCode(), p.quantity(), p.materialsReserved(), p.nextSequence(),
                p.operations().stream().map(WorkPlanResponses::operation).toList());
    }

    static WorkResources resources(WorkPlanning.Resources r) {
        return new WorkResources(
                r.machines().stream().map(m -> new Machine(m.machine().id(), m.machine().name(), m.machine().operationCodes(),
                        m.availability().name(), holder(m.holder()))).toList(),
                r.operators().stream().map(o -> new Operator(o.operator().id(), o.operator().name(), o.operator().qualifiedCodes(),
                        holder(o.holder()))).toList());
    }

    private static CurrentAssignment holder(Planning.Holder h) {
        return h == null ? null : new CurrentAssignment(h.workOrderId(), h.workOrderCode(), h.sequence());
    }
}
