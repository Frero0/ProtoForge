package it.protoforge.production.application;

import it.protoforge.production.domain.WorkOrder;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// The prerequisite adapter runs before opening the database transaction.
@Service
@PreAuthorize("hasRole('production')")
public class OrderWriter {
    private final OrderStore store;
    public OrderWriter(OrderStore store) { this.store = store; }
    @Transactional
    public WorkOrder insert(WorkOrder order) { return store.insert(order); }
}
