package it.protoforge.production.infrastructure.persistence;

import it.protoforge.production.application.PlanStore;
import it.protoforge.production.domain.Planning.*;
import it.protoforge.production.domain.WorkOrder;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceException;
import java.util.*;
import org.springframework.stereotype.Repository;

@Repository
public class JpaPlanStore implements PlanStore {
    private static final String HOLDERS = "SELECT p.machine_id, p.operator_id, p.work_order_id, w.code, p.sequence "
            + "FROM work_plan_operations p JOIN work_orders w ON w.id = p.work_order_id WHERE p.status = 'ASSIGNED'";
    private final EntityManager em;
    public JpaPlanStore(EntityManager em) { this.em = em; }

    @Override public Optional<WorkOrder> lock(UUID orderId) {
        return Optional.ofNullable(em.find(OrderEntity.class, orderId, LockModeType.PESSIMISTIC_WRITE)).map(OrderEntity::toDomain);
    }
    @Override public Optional<WorkOrder> find(UUID orderId) {
        return Optional.ofNullable(em.find(OrderEntity.class, orderId)).map(OrderEntity::toDomain);
    }

    @Override public List<Operation> operations(WorkOrder order) {
        var rows = new HashMap<Integer, PlanOperationEntity>();
        for (var r : em.createQuery("select o from PlanOperationEntity o where o.orderId = :o", PlanOperationEntity.class)
                .setParameter("o", order.id()).getResultList()) rows.put(r.sequence, r);
        if (rows.isEmpty()) return List.of();
        var history = new HashMap<Integer, List<Assignment>>();
        for (var a : em.createQuery("select a from PlanAssignmentEntity a where a.orderId = :o order by a.sequence, a.operationVersion",
                PlanAssignmentEntity.class).setParameter("o", order.id()).getResultList()) {
            history.computeIfAbsent(a.sequence, k -> new ArrayList<>())
                    .add(new Assignment(a.machineId, a.operatorId, a.assignedAt, a.operationVersion));
        }
        var completions = new HashMap<Integer, Completion>();
        for (var c : em.createQuery("select c from PlanCompletionEntity c where c.orderId = :o", PlanCompletionEntity.class)
                .setParameter("o", order.id()).getResultList()) {
            completions.put(c.sequence, new Completion(c.id, c.completedAt, c.operationVersion, c.machineId, c.operatorId));
        }
        var result = new ArrayList<Operation>();
        for (var s : order.specification().operations()) {
            var row = rows.get(s.sequence());
            if (row == null) throw new IllegalStateException("Piano incompleto per la commessa " + order.id());
            result.add(new Operation(s.sequence(), s.code(), s.description(), Status.valueOf(row.status), row.version,
                    history.getOrDefault(s.sequence(), List.of()), completions.get(s.sequence())));
        }
        return result;
    }

    @Override public boolean materialsReserved(UUID orderId) {
        return ((Number) em.createNativeQuery("SELECT count(*) FROM material_attempts WHERE work_order_id = :o AND status = 'RESERVED'")
                .setParameter("o", orderId).getSingleResult()).longValue() > 0;
    }

    @Override public Optional<Holder> machineHolder(String machineId) { return holder("p.machine_id", machineId); }
    @Override public Optional<Holder> operatorHolder(String operatorId) { return holder("p.operator_id", operatorId); }
    @Override public Map<String, Holder> machineHolders() { return holders(0); }
    @Override public Map<String, Holder> operatorHolders() { return holders(1); }

    @Override public Map<String, AssignedOperation> assignedOperations() {
        var result = new HashMap<String, AssignedOperation>();
        for (Object row : em.createNativeQuery("SELECT p.machine_id, p.operator_id, p.work_order_id, w.code AS order_code, p.sequence, o.code, p.version "
                + "FROM work_plan_operations p JOIN work_orders w ON w.id = p.work_order_id "
                + "JOIN work_order_operations o ON o.order_id = p.work_order_id AND o.sequence = p.sequence WHERE p.status = 'ASSIGNED'").getResultList()) {
            var r = (Object[]) row;
            result.put((String) r[0], new AssignedOperation(holder(r), (String) r[5], ((Number) r[6]).longValue(), (String) r[1]));
        }
        return result;
    }

    private Optional<Holder> holder(String column, String id) {
        List<?> rows = em.createNativeQuery(HOLDERS + " AND " + column + " = :id").setParameter("id", id).getResultList();
        return rows.stream().map(r -> holder((Object[]) r)).findFirst();
    }
    private Map<String, Holder> holders(int column) {
        var result = new HashMap<String, Holder>();
        for (Object r : em.createNativeQuery(HOLDERS).getResultList()) result.put((String) ((Object[]) r)[column], holder((Object[]) r));
        return result;
    }
    private static Holder holder(Object[] r) { return new Holder((UUID) r[2], (String) r[3], ((Number) r[4]).intValue()); }

    @Override public void create(Plan plan, Operation changed) {
        for (var op : plan.operations()) {
            var row = new PlanOperationEntity(plan.workOrderId(), op.sequence());
            apply(row, op.sequence() == changed.sequence() ? changed : op);
            em.persist(row);
        }
        record(plan.workOrderId(), changed);
        flush();
    }

    @Override public void save(UUID orderId, Operation changed) {
        var key = new PlanOperationEntity.Key();
        key.orderId = orderId; key.sequence = changed.sequence();
        apply(em.find(PlanOperationEntity.class, key), changed);
        record(orderId, changed);
        flush();
    }

    private static void apply(PlanOperationEntity row, Operation op) {
        row.status = op.status().name(); row.version = op.version();
        var current = op.current();
        row.machineId = current == null ? null : current.machineId();
        row.operatorId = current == null ? null : current.operatorId();
    }

    // A changed operation adds either its newest history entry or its completion.
    private void record(UUID orderId, Operation op) {
        if (op.status() == Status.COMPLETED) {
            var c = op.completion();
            var e = new PlanCompletionEntity();
            e.id = c.completionId(); e.orderId = orderId; e.sequence = op.sequence(); e.operationVersion = c.operationVersion();
            e.machineId = c.machineId(); e.operatorId = c.operatorId(); e.completedAt = c.completedAt();
            em.persist(e);
        } else {
            var a = op.current();
            var e = new PlanAssignmentEntity();
            e.orderId = orderId; e.sequence = op.sequence(); e.operationVersion = a.operationVersion();
            e.machineId = a.machineId(); e.operatorId = a.operatorId(); e.assignedAt = a.assignedAt();
            em.persist(e);
        }
    }

    // The partial unique indexes decide concurrent assignments of the same resource.
    private void flush() {
        try {
            em.flush();
        } catch (PersistenceException e) {
            for (Throwable cause = e; cause != null; cause = cause.getCause()) {
                if (cause instanceof org.hibernate.exception.ConstraintViolationException c && "23505".equals(c.getSQLState())) {
                    if ("uq_work_plan_machine_assigned".equals(c.getConstraintName())) throw new Rejected(Reason.MACHINE_BUSY);
                    if ("uq_work_plan_operator_assigned".equals(c.getConstraintName())) throw new Rejected(Reason.OPERATOR_BUSY);
                }
            }
            throw e;
        }
    }
}
