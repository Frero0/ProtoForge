package it.protoforge.production.infrastructure.persistence;
import jakarta.persistence.*;
import java.util.UUID;
@Entity @Table(name="material_attempts")
class MaterialAttemptEntity {
    @Id UUID id;
    @Column(name="client_key",nullable=false) UUID clientKey;
    @Column(name="work_order_id",nullable=false) UUID orderId;
    @Column(nullable=false,length=16) String status;
    @Column(nullable=false,columnDefinition="text") String state;
    protected MaterialAttemptEntity(){}
}
