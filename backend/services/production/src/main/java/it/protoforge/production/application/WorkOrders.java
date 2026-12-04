package it.protoforge.production.application;

import it.protoforge.production.domain.WorkOrder;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("hasRole('production')")
public class WorkOrders {
    private final Prerequisites prerequisites;
    private final OrderStore store;
    private final OrderWriter writer;
    public WorkOrders(Prerequisites prerequisites, OrderStore store, OrderWriter writer) {
        this.prerequisites = prerequisites;
        this.store = store;
        this.writer = writer;
    }
    public WorkOrder create(CreateOrder command) {
        var snapshots = prerequisites.resolve(command);
        return writer.insert(new WorkOrder(UUID.randomUUID(), command.code(), command.quantity(), "CREATED",
                Instant.now().truncatedTo(ChronoUnit.MICROS), snapshots.specification(), snapshots.quote()));
    }
    @Transactional(readOnly = true)
    public WorkOrder get(UUID id) {
        return store.find(id).orElseThrow(() -> new OrderFailure(OrderFailure.Reason.NOT_FOUND));
    }
}
