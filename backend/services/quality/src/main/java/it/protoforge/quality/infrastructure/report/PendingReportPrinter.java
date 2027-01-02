package it.protoforge.quality.infrastructure.report;

import it.protoforge.quality.application.ReportPrinter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Provisional, until the third stage of TSK-18 replaces it with Gotenberg: every other check of the report already
 * works, and the last one answers that the PDF is not available. It calls nobody.
 */
@Component
public class PendingReportPrinter implements ReportPrinter {
    private static final Logger LOG = LoggerFactory.getLogger(PendingReportPrinter.class);

    @Override
    public byte[] print(ReportData data) {
        LOG.warn("Rapporto non disponibile: generazione non ancora realizzata, commessa {}", data.lot().workOrderId());
        throw new ReportUnavailable();
    }
}
