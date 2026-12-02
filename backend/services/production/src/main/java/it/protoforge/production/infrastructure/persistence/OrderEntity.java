package it.protoforge.production.infrastructure.persistence;

import it.protoforge.production.domain.WorkOrder;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "work_orders")
class OrderEntity {
    @Id UUID id;
    @Column(nullable = false, length = 32) String code;
    @Column(nullable = false) int quantity;
    @Column(nullable = false, length = 16) String status;
    @Column(name = "created_at", nullable = false) Instant createdAt;
    @Column(name = "specification_id", nullable = false, length = 64) String specificationId;
    @Column(name = "specification_revision", nullable = false) int specificationRevision;
    @Column(nullable = false) String title;
    @Column(name = "material_code", nullable = false, length = 64) String materialCode;
    @Column(nullable = false, length = 1024) String tolerances;
    @Column(name = "quote_id", nullable = false, length = 64) String quoteId;
    @Column(name = "quote_status", nullable = false, length = 16) String quoteStatus;
    @Column(name = "quote_quantity", nullable = false) int quoteQuantity;
    @ElementCollection
    @CollectionTable(name = "work_order_operations", joinColumns = @JoinColumn(name = "order_id"))
    @OrderBy("sequence ASC")
    List<OperationValue> operations = new ArrayList<>();
    protected OrderEntity() {}
    static OrderEntity from(WorkOrder o) {
        var e = new OrderEntity();
        e.id=o.id(); e.code=o.code(); e.quantity=o.quantity(); e.status=o.status(); e.createdAt=o.createdAt();
        var s=o.specification();
        e.specificationId=s.id(); e.specificationRevision=s.revision(); e.title=s.title();
        e.materialCode=s.materialCode(); e.tolerances=s.tolerances();
        e.quoteId=o.quote().id(); e.quoteStatus=o.quote().status(); e.quoteQuantity=o.quote().quantity();
        for (var op:s.operations()) e.operations.add(new OperationValue(op));
        return e;
    }
    WorkOrder toDomain() {
        return new WorkOrder(id, code, quantity, status, createdAt,
            new WorkOrder.Specification(specificationId, specificationRevision, title, materialCode, tolerances,
                operations.stream().map(OperationValue::toDomain).toList()),
            new WorkOrder.Quote(quoteId, quoteStatus, quoteQuantity));
    }
}

@Embeddable
class OperationValue {
    @Column(name = "sequence", nullable = false) int sequence;
    @Column(name = "code", nullable = false, length = 64) String code;
    @Column(nullable = false, length = 1024) String description;
    protected OperationValue() {}
    OperationValue(WorkOrder.Operation o) { sequence=o.sequence(); code=o.code(); description=o.description(); }
    WorkOrder.Operation toDomain() { return new WorkOrder.Operation(sequence, code, description); }
}
