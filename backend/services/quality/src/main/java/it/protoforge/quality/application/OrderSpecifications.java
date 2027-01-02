package it.protoforge.quality.application;

import it.protoforge.quality.application.SpecificationGateway.OrderSpecification;
import it.protoforge.quality.domain.Inspecting.Reason;
import it.protoforge.quality.domain.Inspecting.Rejected;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** The specification of the orders that Quality is inspecting (TSK-16). */
@Service
@PreAuthorize("hasRole('quality')")
public class OrderSpecifications {
    private final QualityStore store;
    private final SpecificationGateway production;
    private final TransactionTemplate reading;

    public OrderSpecifications(QualityStore store, SpecificationGateway production, PlatformTransactionManager transactions) {
        this.store = store;
        this.production = production;
        this.reading = new TransactionTemplate(transactions);
        this.reading.setReadOnly(true);
    }

    /**
     * Not {@code @Transactional}: the transaction ends, and gives back its connection, before Production is called.
     * Otherwise a slow Production would take every connection, and nobody could record an inspection.
     */
    public OrderSpecification read(UUID workOrderId) {
        if (reading.execute(status -> store.lot(workOrderId)).isEmpty()) throw new Rejected(Reason.LOT_NOT_FOUND);
        return production.read(workOrderId);
    }
}
