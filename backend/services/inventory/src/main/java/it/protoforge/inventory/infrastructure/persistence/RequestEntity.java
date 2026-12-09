package it.protoforge.inventory.infrastructure.persistence;
import jakarta.persistence.*;
import java.util.UUID;
@Entity @Table(name="reservation_requests")
class RequestEntity {
    @Id UUID id;
    @Column(nullable=false,length=256) String owner;
    @Column(name="work_order_id",nullable=false) UUID workOrderId;
    @Column(nullable=false,columnDefinition="text") String payload;
    @Column(nullable=false,columnDefinition="text") String decision;
    @Column(nullable=false,length=16) String status;
    protected RequestEntity(){}
}
