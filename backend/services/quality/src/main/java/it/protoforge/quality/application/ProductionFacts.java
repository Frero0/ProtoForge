package it.protoforge.quality.application;

import it.protoforge.quality.application.IncomingEvents.*;
import it.protoforge.quality.application.IncomingEvents.Unprocessable.Cause;
import it.protoforge.quality.domain.Inspecting.Lot;
import it.protoforge.quality.domain.PieceIdentity;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Applies the facts received from Production, in the order of the checks of contracts/events. Inbox and effects are
 * saved in the same transaction. A violated unique constraint is a lost race: the whole attempt is repeated.
 * "Already applied" is decided first but read last: if another transaction commits the same fact in between, the
 * message is recognized instead of looking inconsistent with the data that fact has just produced.
 */
@Service
public class ProductionFacts {
    private final EventInbox inbox;
    private final QualityStore store;
    public ProductionFacts(EventInbox inbox, QualityStore store) { this.inbox = inbox; this.store = store; }

    @Transactional
    public Result apply(Incoming event) {
        if (!inbox.claim(event)) return Result.DUPLICATE;
        var last = inbox.lastVersion(event);
        Result result = last.isPresent() && event.aggregateVersion() < last.getAsLong() ? Result.SUPERSEDED
                : switch (event.fact()) {
                    case OperationCompleted c -> completed(event, c);
                    case ReworkCompleted r -> reworked(event, r);
                };
        inbox.record(event.eventId(), result);
        return result;
    }

    private Result completed(Incoming event, OperationCompleted c) {
        var others = store.completions(c.workOrderId());
        var sameCode = store.lotByCode(c.workOrderCode());
        var same = store.completion(c.completionId());
        if (same.isPresent()) return alreadyApplied(event, same.get().equals(c));
        consistent(event, event.aggregateId().equals(c.workOrderId() + ":" + c.sequence()), "aggregateId");
        envelope(event, c.operationVersion(), c.completedAt(), c.workOrderId());
        for (var other : others) {
            consistent(event, other.workOrderCode().equals(c.workOrderCode()) && other.quantity() == c.quantity(), "codice o quantità della commessa");
            consistent(event, other.sequence() != c.sequence(), "lavorazione già completata");
            consistent(event, !(other.lastOperation() && c.lastOperation()), "ultima lavorazione già ricevuta");
        }
        if (c.lastOperation()) {
            consistent(event, sameCode.isEmpty(), "codice di un'altra commessa");
            store.saveCompletion(c);
            store.open(new Lot(c.workOrderId(), c.workOrderCode(), c.quantity(), Instant.now().truncatedTo(ChronoUnit.MICROS)));
            return Result.APPLIED;
        }
        store.saveCompletion(c);
        return Result.RECORDED;
    }

    private Result reworked(Incoming event, ReworkCompleted r) {
        var lot = store.lot(r.workOrderId());
        var piece = store.lockPiece(r.pieceId());
        var same = store.rework(r.reworkId());
        if (same.isPresent()) return alreadyApplied(event, same.get().equals(r));
        consistent(event, event.aggregateId().equals(r.pieceId()), "aggregateId");
        envelope(event, r.inspectionNumber(), r.completedAt(), r.workOrderId());
        consistent(event, lot.isPresent() && lot.get().workOrderCode().equals(r.workOrderCode()), "lotto");
        consistent(event, PieceIdentity.number(r.workOrderCode(), lot.get().quantity(), r.pieceId()).isPresent(), "pezzo fuori dalla commessa");
        consistent(event, piece.isPresent() && piece.get().canReturnFromRework(r.inspectionNumber()), "verifica non respinta");
        store.saveRework(r);
        return Result.APPLIED;
    }

    private static Result alreadyApplied(Incoming event, boolean sameContent) {
        consistent(event, sameContent, "fatto già ricevuto con contenuto diverso");
        return Result.ALREADY_APPLIED;
    }
    private static void envelope(Incoming event, long version, Instant at, UUID workOrderId) {
        consistent(event, event.aggregateVersion() == version, "aggregateVersion");
        consistent(event, event.occurredAt().equals(at), "occurredAt");
        consistent(event, event.correlationId().equals(workOrderId), "correlationId");
    }
    private static void consistent(Incoming event, boolean condition, String what) {
        if (!condition) throw new Unprocessable(Cause.INCONSISTENT_FACT, event.eventId(), what);
    }
}
