package it.protoforge.production.application;

import it.protoforge.production.application.IncomingEvents.*;
import it.protoforge.production.application.IncomingEvents.Unprocessable.Cause;
import it.protoforge.production.domain.PieceIdentity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Applies the outcomes received from Quality, in the order of the checks of contracts/events. Inbox and projection are
 * saved in the same transaction. A violated unique constraint is a lost race: the whole attempt is repeated.
 * "Already applied" is decided before the consistency checks but read under the lock of the piece: if another
 * transaction commits the same fact in between, the message is recognized instead of looking inconsistent with it.
 */
@Service
public class QualityFacts {
    private final EventInbox inbox;
    private final OrderStore orders;
    private final OutcomeStore store;
    public QualityFacts(EventInbox inbox, OrderStore orders, OutcomeStore store) { this.inbox = inbox; this.orders = orders; this.store = store; }

    @Transactional
    public Result apply(Incoming<InspectionRecorded> event) {
        if (!inbox.claim(event)) return Result.DUPLICATE;
        var last = inbox.lastVersion(event);
        var result = last.isPresent() && event.aggregateVersion() < last.getAsLong() ? Result.SUPERSEDED : inspected(event, event.fact());
        inbox.record(event.eventId(), result);
        return result;
    }

    private Result inspected(Incoming<?> event, InspectionRecorded fact) {
        var inspection = fact.inspection();
        var order = orders.find(fact.workOrderId()).filter(o -> o.code().equals(fact.workOrderCode()));
        var number = order.map(o -> PieceIdentity.number(o.code(), o.quantity(), fact.pieceId()));
        var piece = number.filter(n -> n.isPresent()).map(n -> store.lockOrCreatePiece(order.get(), n.getAsInt()));
        var same = store.outcome(inspection.id());
        if (same.isPresent()) {
            consistent(event, same.get().equals(fact), "fatto già ricevuto con contenuto diverso");
            return Result.ALREADY_APPLIED;
        }
        consistent(event, event.aggregateId().equals(fact.pieceId()), "aggregateId");
        consistent(event, event.aggregateVersion() == inspection.number(), "aggregateVersion");
        consistent(event, event.occurredAt().equals(inspection.inspectedAt()), "occurredAt");
        consistent(event, event.correlationId().equals(fact.workOrderId()), "correlationId");
        consistent(event, order.isPresent(), "commessa");
        consistent(event, piece.isPresent(), "pezzo fuori dalla commessa");
        consistent(event, piece.get().expects(inspection.number()), "verifica non attesa");
        store.saveOutcome(fact.pieceId(), inspection);
        return Result.APPLIED;
    }

    private static void consistent(Incoming<?> event, boolean condition, String what) {
        if (!condition) throw new Unprocessable(Cause.INCONSISTENT_FACT, event.eventId(), what);
    }
}
