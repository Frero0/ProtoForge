package it.protoforge.production.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Outcomes known to Production and reworks (TSK-10, ADR-0008). Pure rules: no Spring, no persistence. */
public final class Outcomes {
    private Outcomes() {}

    public enum Outcome { ACCEPTED, REJECTED }
    public enum PieceStatus { ACCEPTED, REJECTED, IN_REWORK, AWAITING_REINSPECTION }

    /** Stable codes of the contract; the API maps them to HTTP statuses. */
    public enum Reason { ORDER_NOT_FOUND, PIECE_NOT_FOUND, OUTCOME_NOT_AVAILABLE, PIECE_NOT_REJECTED, REWORK_NOT_REQUESTED }

    public static final class Rejected extends RuntimeException {
        private final Reason reason;
        public Rejected(Reason reason) { super(reason.name(), null, false, false); this.reason = reason; }
        public Reason reason() { return reason; }
    }

    public record Inspection(UUID id, int number, Outcome outcome, String defectCode, Instant inspectedAt) {}
    /** Remedies one rejected inspection; completedAt is null until the piece is ready for a new one. */
    public record Rework(UUID id, int inspectionNumber, Instant requestedAt, Instant completedAt) {
        public boolean completed() { return completedAt != null; }
    }

    /** Result of a command: changed is the rework decided or completed now, null for a repetition without effect. */
    public record Result(Piece piece, Rework changed) {}

    /** A piece with its outcomes and reworks, both by inspection number. */
    public record Piece(String pieceId, UUID workOrderId, List<Inspection> inspections, List<Rework> reworks) {
        public Piece { inspections = List.copyOf(inspections); reworks = List.copyOf(reworks); }

        public Inspection last() { return inspections.getLast(); }

        public PieceStatus status() {
            if (last().outcome() == Outcome.ACCEPTED) return PieceStatus.ACCEPTED;
            return rework(last().number()).map(r -> r.completed() ? PieceStatus.AWAITING_REINSPECTION : PieceStatus.IN_REWORK)
                    .orElse(PieceStatus.REJECTED);
        }

        /** The first outcome, or the one that follows a completed rework. */
        public boolean expects(int number) {
            return inspections.isEmpty() ? number == 1 : number == last().number() + 1 && status() == PieceStatus.AWAITING_REINSPECTION;
        }

        /** Checks in the precedence order of the contract; the first failing check wins. */
        public Result requestRework(int number, UUID id, Instant now) {
            if (rework(number).isPresent()) return new Result(this, null);
            var inspection = inspections.stream().filter(i -> i.number() == number).findFirst()
                    .orElseThrow(() -> new Rejected(Reason.OUTCOME_NOT_AVAILABLE));
            if (inspection.outcome() == Outcome.ACCEPTED) throw new Rejected(Reason.PIECE_NOT_REJECTED);
            return with(new Rework(id, number, now, null));
        }

        public Result completeRework(int number, Instant now) {
            var rework = rework(number).orElseThrow(() -> new Rejected(Reason.REWORK_NOT_REQUESTED));
            if (rework.completed()) return new Result(this, null);
            // A clock set back between the two commands must not make the completion precede the decision.
            return with(new Rework(rework.id(), number, rework.requestedAt(), now.isBefore(rework.requestedAt()) ? rework.requestedAt() : now));
        }

        private Optional<Rework> rework(int number) { return reworks.stream().filter(r -> r.inspectionNumber() == number).findFirst(); }
        private Result with(Rework changed) {
            // Only the last inspection can still be without a completed rework, so the order by number is kept.
            var list = new ArrayList<>(reworks);
            list.removeIf(r -> r.inspectionNumber() == changed.inspectionNumber());
            list.add(changed);
            return new Result(new Piece(pieceId, workOrderId, inspections, list), changed);
        }
    }

    public record Counts(int awaitingOutcome, int accepted, int rejected, int inRework, int awaitingReinspection) {
        /** Pieces without an outcome are not saved: they are the ones missing from the quantity. */
        public static Counts of(int quantity, List<Piece> pieces) {
            return new Counts(quantity - pieces.size(), count(pieces, PieceStatus.ACCEPTED), count(pieces, PieceStatus.REJECTED),
                    count(pieces, PieceStatus.IN_REWORK), count(pieces, PieceStatus.AWAITING_REINSPECTION));
        }
        private static int count(List<Piece> pieces, PieceStatus status) { return (int) pieces.stream().filter(p -> p.status() == status).count(); }
    }
}
