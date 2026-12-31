package it.protoforge.quality.application;

import java.util.UUID;

/** The specification of an order, which belongs to Production: Quality asks for it every time and keeps no copy. */
public interface SpecificationGateway {
    record OrderSpecification(UUID workOrderId, String specificationId, int specificationRevision, String title, String materialCode, String tolerances) {}

    /** On behalf of the person of the current request. */
    OrderSpecification read(UUID workOrderId);

    /** Why there is no specification: it is for the log, to the person every reason looks the same. */
    enum Cause { UNREACHABLE, TIMEOUT, REFUSED, INCONSISTENT, UNEXPECTED }

    final class SpecificationUnavailable extends RuntimeException {
        private final Cause reason;
        public SpecificationUnavailable(Cause reason) { super(reason.name(), null, false, false); this.reason = reason; }
        public Cause reason() { return reason; }
    }
}
