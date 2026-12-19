package it.protoforge.quality.application;

import it.protoforge.quality.application.QualityStore.LotCounts;
import it.protoforge.quality.application.QualityStore.PieceSummary;
import it.protoforge.quality.domain.Inspecting.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("hasRole('quality')")
public class Inspections {
    public record LotView(Lot lot, Counts counts, List<PieceSummary> pieces) {}

    private final QualityStore store;
    private final EventOutbox outbox;
    public Inspections(QualityStore store, EventOutbox outbox) { this.store = store; this.outbox = outbox; }

    /** Lots with pieces to inspect or to inspect again, the oldest first. */
    @Transactional(readOnly = true)
    public List<LotCounts> openLots() {
        return store.lots().stream().filter(l -> l.counts().workForQuality())
                .sorted(Comparator.comparing((LotCounts l) -> l.lot().openedAt()).thenComparing(l -> l.lot().workOrderCode())).toList();
    }

    // Reads use several queries: REPEATABLE READ gives them one snapshot, without locks.
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public LotView lot(UUID workOrderId) {
        var lot = existing(workOrderId);
        var pieces = store.pieces(workOrderId);
        return new LotView(lot, Counts.of(lot.quantity(), count(pieces, PieceStatus.ACCEPTED), count(pieces, PieceStatus.REJECTED),
                count(pieces, PieceStatus.AWAITING_REINSPECTION)), pieces);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Piece piece(UUID workOrderId, String pieceId) {
        existing(workOrderId).number(pieceId);
        return store.piece(pieceId).orElseGet(() -> Piece.neverInspected(pieceId, workOrderId));
    }

    @Transactional
    public Result inspect(UUID workOrderId, String pieceId, int number, Report report) {
        // Without a lot Quality does not know the quantity: it cannot tell whether the piece exists.
        var lot = store.lot(workOrderId).orElseThrow(() -> new Rejected(Reason.LOT_NOT_OPEN));
        var piece = store.lockOrCreatePiece(lot, lot.number(pieceId));
        var result = piece.inspect(number, report, UUID.randomUUID(), Instant.now().truncatedTo(ChronoUnit.MICROS));
        // ADR-0008: the inspection and its event are saved together; a repetition without effect has no event.
        if (result.recorded()) {
            store.saveInspection(result.piece());
            outbox.append(QualityEvents.inspectionRecorded(UUID.randomUUID(), lot, pieceId, result.piece().last()));
        }
        return result;
    }

    private Lot existing(UUID workOrderId) { return store.lot(workOrderId).orElseThrow(() -> new Rejected(Reason.LOT_NOT_FOUND)); }
    private static int count(List<PieceSummary> pieces, PieceStatus status) {
        return (int) pieces.stream().filter(p -> p.status() == status).count();
    }
}
