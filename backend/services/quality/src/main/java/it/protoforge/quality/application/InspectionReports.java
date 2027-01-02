package it.protoforge.quality.application;

import it.protoforge.quality.application.QualityStore.FinishedLot;
import it.protoforge.quality.application.QualityStore.ReportedPiece;
import it.protoforge.quality.application.ReportPrinter.ReportData;
import it.protoforge.quality.domain.Inspecting.Lot;
import it.protoforge.quality.domain.Inspecting.Reason;
import it.protoforge.quality.domain.Inspecting.Rejected;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** The lots with every piece accepted, and their inspection report (TSK-18, ADR-0013). Nothing is written or kept. */
@Service
@PreAuthorize("hasRole('quality')")
public class InspectionReports {
    /** Largest report: both limits, because a piece may be inspected any number of times. */
    static final int MAX_PIECES = 200, MAX_INSPECTIONS = 1000;

    public record InspectionReport(String workOrderCode, byte[] pdf) {}
    private record Finished(Lot lot, List<ReportedPiece> pieces) {}

    private final QualityStore store;
    private final SpecificationGateway production;
    private final ReportPrinter printer;
    private final TransactionTemplate reading;

    public InspectionReports(QualityStore store, SpecificationGateway production, ReportPrinter printer, PlatformTransactionManager transactions) {
        this.store = store;
        this.production = production;
        this.printer = printer;
        this.reading = new TransactionTemplate(transactions);
        this.reading.setReadOnly(true);
        // Several queries: REPEATABLE READ gives them one snapshot, without locks.
        this.reading.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
    }

    /** The latest finished first. Sorted here, as the open lots: the order of the codes does not depend on the database. */
    @Transactional(readOnly = true)
    public List<FinishedLot> finishedLots() {
        return store.finishedLots().stream()
                .sorted(Comparator.comparing(FinishedLot::finishedAt).reversed().thenComparing(l -> l.lot().workOrderCode())).toList();
    }

    /**
     * Not {@code @Transactional}: the transaction ends, and gives back its connection, before Production is called.
     * Otherwise slow reports would take every connection, and nobody could record an inspection.
     */
    public InspectionReport report(UUID workOrderId) {
        var finished = reading.execute(status -> read(workOrderId));
        var specification = production.read(workOrderId);
        var finishedAt = finished.pieces().stream().flatMap(p -> p.inspections().stream()).map(i -> i.inspection().inspectedAt())
                .max(Comparator.naturalOrder()).orElseThrow();
        return new InspectionReport(finished.lot().workOrderCode(), printer.print(new ReportData(finished.lot(), finishedAt, specification, finished.pieces())));
    }

    /** The checks in the order of the contract. The history, which may be large, is read only if all of them pass. */
    private Finished read(UUID workOrderId) {
        var lot = store.lot(workOrderId).orElseThrow(() -> new Rejected(Reason.LOT_NOT_FOUND));
        var size = store.reportSize(workOrderId);
        if (size.acceptedPieces() != lot.quantity()) throw new Rejected(Reason.LOT_NOT_FINISHED);
        if (lot.quantity() > MAX_PIECES || size.inspections() > MAX_INSPECTIONS) throw new Rejected(Reason.REPORT_TOO_LARGE);
        return new Finished(lot, store.reportedPieces(workOrderId));
    }
}
