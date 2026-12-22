package it.protoforge.production.application;

import it.protoforge.production.domain.Outcomes.*;
import it.protoforge.production.domain.PieceIdentity;
import it.protoforge.production.domain.WorkOrder;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** Outcomes of an order and the reworks decided by the production manager. WorkOrder never changes here. */
@Service
@PreAuthorize("hasRole('production')")
public class Reworks {
    public record QualityView(WorkOrder order, Counts counts, List<Piece> pieces) {
        /** Every distinct piece is accepted: several inspections of the same piece count once. */
        public boolean closable() { return counts.accepted() == order.quantity(); }
    }

    private final OrderStore orders;
    private final OutcomeStore store;
    private final EventOutbox outbox;
    public Reworks(OrderStore orders, OutcomeStore store, EventOutbox outbox) { this.orders = orders; this.store = store; this.outbox = outbox; }

    // Reads use several queries: REPEATABLE READ gives them one snapshot, without locks.
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public QualityView quality(UUID orderId) {
        var order = order(orderId);
        var pieces = store.pieces(orderId);
        return new QualityView(order, Counts.of(order.quantity(), pieces), pieces);
    }

    /** The decision stays in Production: no event. */
    @Transactional
    public Result request(UUID orderId, String pieceId, int inspectionNumber) {
        belongs(order(orderId), pieceId);
        var piece = store.lockPiece(pieceId).orElseThrow(() -> new Rejected(Reason.OUTCOME_NOT_AVAILABLE));
        var result = piece.requestRework(inspectionNumber, UUID.randomUUID(), now());
        if (result.changed() != null) store.saveRework(pieceId, result.changed());
        return result;
    }

    @Transactional
    public Result complete(UUID orderId, String pieceId, int inspectionNumber) {
        var order = order(orderId);
        belongs(order, pieceId);
        var piece = store.lockPiece(pieceId).orElseThrow(() -> new Rejected(Reason.REWORK_NOT_REQUESTED));
        var result = piece.completeRework(inspectionNumber, now());
        // ADR-0008: the completion and its event are saved together; a repetition without effect has no event.
        if (result.changed() != null) {
            store.saveRework(pieceId, result.changed());
            outbox.append(ProductionEvents.reworkCompleted(UUID.randomUUID(), order, pieceId, result.changed()));
        }
        return result;
    }

    private WorkOrder order(UUID orderId) { return orders.find(orderId).orElseThrow(() -> new Rejected(Reason.ORDER_NOT_FOUND)); }
    private static void belongs(WorkOrder order, String pieceId) {
        if (PieceIdentity.number(order.code(), order.quantity(), pieceId).isEmpty()) throw new Rejected(Reason.PIECE_NOT_FOUND);
    }
    private static Instant now() { return Instant.now().truncatedTo(ChronoUnit.MICROS); }
}
