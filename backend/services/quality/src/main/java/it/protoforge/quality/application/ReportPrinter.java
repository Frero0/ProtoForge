package it.protoforge.quality.application;

import it.protoforge.quality.application.QualityStore.ReportedPiece;
import it.protoforge.quality.application.SpecificationGateway.OrderSpecification;
import it.protoforge.quality.domain.Inspecting.Lot;
import java.time.Instant;
import java.util.List;

/** Turns the data of a finished lot into the document that a person downloads: how it is laid out is not known here. */
public interface ReportPrinter {
    /** Everything the report says (TSK-18): the pieces by number, each with its whole history. */
    record ReportData(Lot lot, Instant finishedAt, OrderSpecification specification, List<ReportedPiece> pieces) {
        public ReportData { pieces = List.copyOf(pieces); }
    }

    /** The complete PDF. Called with no transaction open: it may take seconds. */
    byte[] print(ReportData data);

    /** No usable document, whatever the reason. Asking again is safe. */
    final class ReportUnavailable extends RuntimeException {
        public ReportUnavailable() { super("REPORT_UNAVAILABLE", null, false, false); }
    }
}
