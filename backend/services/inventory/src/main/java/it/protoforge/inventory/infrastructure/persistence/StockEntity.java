package it.protoforge.inventory.infrastructure.persistence;
import jakarta.persistence.*;
import java.math.BigDecimal;
@Entity @Table(name="material_stock")
class StockEntity {
    @Id @Column(name="material_code",length=64) String code;
    @Column(nullable=false,length=3) String unit;
    @Column(name="on_hand",nullable=false,precision=18,scale=3) BigDecimal onHand;
    @Column(nullable=false,precision=18,scale=3) BigDecimal reserved;
    protected StockEntity(){}
}
