package it.protoforge.production.application;

import it.protoforge.production.domain.WorkOrder;
import java.util.Optional;
import java.util.UUID;

public interface OrderStore {
    WorkOrder insert(WorkOrder order);
    Optional<WorkOrder> find(UUID id);
}
