package it.protoforge.production.infrastructure.persistence;

import it.protoforge.production.application.OrderStore;
import it.protoforge.production.domain.WorkOrder;
import jakarta.persistence.EntityManager;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class JpaOrderStore implements OrderStore {
    private final EntityManager entityManager;
    public JpaOrderStore(EntityManager entityManager) { this.entityManager = entityManager; }
    @Override
    public WorkOrder insert(WorkOrder order) {
        entityManager.persist(OrderEntity.from(order));
        entityManager.flush();
        return order;
    }
    @Override
    public Optional<WorkOrder> find(UUID id) {
        return Optional.ofNullable(entityManager.find(OrderEntity.class, id)).map(OrderEntity::toDomain);
    }
}
