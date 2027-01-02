package it.protoforge.production.application;

import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What the person inspecting a piece needs to know about its order (TSK-16). Apart from {@link WorkOrders}, which is
 * for the role production and also returns the quote: nothing else of the order leaves this class.
 */
@Service
@PreAuthorize("hasRole('quality')")
public class OrderSpecifications {
    public record OrderSpecification(UUID workOrderId, String id, int revision, String title, String materialCode, String tolerances) {}

    private final OrderStore store;
    public OrderSpecifications(OrderStore store) { this.store = store; }

    /** The snapshot saved in the order when it was created. */
    @Transactional(readOnly = true)
    public OrderSpecification read(UUID workOrderId) {
        var order = store.find(workOrderId).orElseThrow(() -> new OrderFailure(OrderFailure.Reason.NOT_FOUND));
        var s = order.specification();
        return new OrderSpecification(order.id(), s.id(), s.revision(), s.title(), s.materialCode(), s.tolerances());
    }
}
