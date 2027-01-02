package it.protoforge.quality.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Lots, pieces and inspections (TSK-10, ADR-0008). Pure rules: no Spring, no persistence. */
public final class Inspecting {
    private Inspecting() {}

    public enum Outcome { ACCEPTED, REJECTED }
    public enum PieceStatus { AWAITING_INSPECTION, ACCEPTED, REJECTED, AWAITING_REINSPECTION }

    /** Stable codes of the contract; the API maps them to HTTP statuses. */
    public enum Reason {
        LOT_NOT_FOUND, PIECE_NOT_FOUND, LOT_NOT_OPEN, INSPECTION_CONFLICT, PIECE_ALREADY_ACCEPTED,
        REWORK_NOT_COMPLETED, INSPECTION_NUMBER_UNEXPECTED, LOT_NOT_FINISHED, REPORT_TOO_LARGE
    }

    public static final class Rejected extends RuntimeException {
        private final Reason reason;
        private final Integer expectedNumber;
        public Rejected(Reason reason) { this(reason, null); }
        Rejected(Reason reason, Integer expectedNumber) {
            super(reason.name(), null, false, false);
            this.reason = reason; this.expectedNumber = expectedNumber;
        }
        public Reason reason() { return reason; }
        public Integer expectedNumber() { return expectedNumber; }
    }

    public record Lot(UUID workOrderId, String workOrderCode, int quantity, Instant openedAt) {
        /** The number of one of its pieces; an ID outside the order is a piece that does not exist. */
        public int number(String pieceId) {
            return PieceIdentity.number(workOrderCode, quantity, pieceId).orElseThrow(() -> new Rejected(Reason.PIECE_NOT_FOUND));
        }
        public String pieceId(int number) { return PieceIdentity.id(workOrderCode, quantity, number); }
    }

    public record Counts(int awaitingInspection, int accepted, int rejected, int awaitingReinspection) {
        /** Pieces never inspected are not saved: they are the ones missing from the quantity. */
        public static Counts of(int quantity, int accepted, int rejected, int awaitingReinspection) {
            return new Counts(quantity - accepted - rejected - awaitingReinspection, accepted, rejected, awaitingReinspection);
        }
        public boolean workForQuality() { return awaitingInspection > 0 || awaitingReinspection > 0; }
    }

    /** What the person reports; two identical reports with the same number are the same inspection. */
    public record Report(Outcome outcome, String defectCode, String notes) {}
    public record Inspection(int number, UUID id, Report report, Instant inspectedAt) {}

    /** Result of a command: recorded is false for a repetition without effect. */
    public record Result(Piece piece, boolean recorded) {}

    public record Piece(String pieceId, UUID workOrderId, PieceStatus status, List<Inspection> inspections) {
        public Piece { inspections = List.copyOf(inspections); }

        public static Piece neverInspected(String pieceId, UUID workOrderId) {
            return new Piece(pieceId, workOrderId, PieceStatus.AWAITING_INSPECTION, List.of());
        }

        /** Number of the inspection that can be recorded now, null if accepted or waiting for a rework. */
        public Integer nextNumber() {
            return status == PieceStatus.ACCEPTED || status == PieceStatus.REJECTED ? null : inspections.size() + 1;
        }
        public Inspection last() { return inspections.isEmpty() ? null : inspections.getLast(); }

        /** Checks in the precedence order of the contract; the first failing check wins. */
        public Result inspect(int number, Report report, UUID id, Instant now) {
            var recorded = inspections.stream().filter(i -> i.number() == number).findFirst();
            if (recorded.isPresent()) {
                if (!recorded.get().report().equals(report)) throw new Rejected(Reason.INSPECTION_CONFLICT);
                return new Result(this, false);
            }
            if (status == PieceStatus.ACCEPTED) throw new Rejected(Reason.PIECE_ALREADY_ACCEPTED);
            if (status == PieceStatus.REJECTED) throw new Rejected(Reason.REWORK_NOT_COMPLETED);
            if (number != nextNumber()) throw new Rejected(Reason.INSPECTION_NUMBER_UNEXPECTED, nextNumber());
            var history = new ArrayList<>(inspections);
            history.add(new Inspection(number, id, report, now));
            return new Result(new Piece(pieceId, workOrderId, PieceStatus.valueOf(report.outcome().name()), history), true);
        }

        /** A rework remedies the last inspection, which must be a rejection. */
        public boolean canReturnFromRework(int rejectedNumber) {
            return status == PieceStatus.REJECTED && last().number() == rejectedNumber;
        }
    }
}
