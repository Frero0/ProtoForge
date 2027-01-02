package it.protoforge.quality.application;

import it.protoforge.quality.application.IncomingEvents.OperationCompleted;
import it.protoforge.quality.application.IncomingEvents.ReworkCompleted;
import it.protoforge.quality.domain.Inspecting.*;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QualityStore {
    record PieceSummary(String pieceId, PieceStatus status, int inspectionCount) {}
    record LotCounts(Lot lot, Counts counts) {}
    /** A lot with every piece accepted; finishedAt is its most recent inspection, the one that finished it. */
    record FinishedLot(Lot lot, Instant finishedAt) {}
    /** What decides whether a report can exist, before reading the history. */
    record ReportSize(long acceptedPieces, long inspections) {}
    /** An inspection and, if it was a rejection already remedied, when Production completed the rework. */
    record ReportedInspection(Inspection inspection, Instant reworkCompletedAt) {}
    record ReportedPiece(String pieceId, List<ReportedInspection> inspections) {}

    Optional<Lot> lot(UUID workOrderId);
    Optional<Lot> lotByCode(String workOrderCode);
    void open(Lot lot);
    /** Every lot with its counts, whatever its state. */
    List<LotCounts> lots();
    /** Pieces with at least one inspection, by number. */
    List<PieceSummary> pieces(UUID workOrderId);
    /** Lots with as many accepted pieces as the quantity, in no order. */
    List<FinishedLot> finishedLots();
    ReportSize reportSize(UUID workOrderId);
    /**
     * Inspected pieces by number, each with its inspections by number. That is the order in which things happened: the
     * instants of inspections and reworks come from the clocks of two services and cannot decide it.
     */
    List<ReportedPiece> reportedPieces(UUID workOrderId);

    Optional<Piece> piece(String pieceId);
    /** The piece with its row lock, if already saved. */
    Optional<Piece> lockPiece(String pieceId);
    /** The piece with its row lock, saved now if it was never inspected; idempotent under concurrency. */
    Piece lockOrCreatePiece(Lot lot, int number);
    void saveInspection(Piece piece);

    Optional<OperationCompleted> completion(UUID completionId);
    List<OperationCompleted> completions(UUID workOrderId);
    void saveCompletion(OperationCompleted completion);
    Optional<ReworkCompleted> rework(UUID reworkId);
    void saveRework(ReworkCompleted rework);
}
