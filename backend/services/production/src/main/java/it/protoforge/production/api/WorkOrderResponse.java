package it.protoforge.production.api;

import it.protoforge.production.domain.WorkOrder;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

record WorkOrderResponse(UUID id, String code, int quantity, String status, Instant createdAt,
                         Specification specification, Quote quote) {
    record Operation(int sequence, String code, String description) {}
    record Specification(String id, int revision, String title, String materialCode,
                         String tolerances, List<Operation> operations) {}
    record Quote(String id, String status, int quantity) {}
    static WorkOrderResponse from(WorkOrder o) {
        var s = o.specification();
        return new WorkOrderResponse(o.id(), o.code(), o.quantity(), o.status(), o.createdAt(),
            new Specification(s.id(), s.revision(), s.title(), s.materialCode(), s.tolerances(),
                s.operations().stream().map(op -> new Operation(op.sequence(), op.code(), op.description())).toList()),
            new Quote(o.quote().id(), o.quote().status(), o.quote().quantity()));
    }
}
