package it.protoforge.production.infrastructure.persistence;
import jakarta.persistence.*;
import java.util.UUID;
@Entity @Table(name="material_demands")
class DemandEntity {
    @Id @Column(name="work_order_id") UUID orderId;
    @Column(nullable=false,columnDefinition="text") String snapshot;
    protected DemandEntity(){}
}
