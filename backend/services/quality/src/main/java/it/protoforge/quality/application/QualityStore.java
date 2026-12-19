package it.protoforge.quality.application;

import it.protoforge.quality.application.IncomingEvents.OperationCompleted;
import it.protoforge.quality.application.IncomingEvents.ReworkCompleted;
import it.protoforge.quality.domain.Inspecting.*;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QualityStore {
    record PieceSummary(String pieceId, PieceStatus status, int inspectionCount) {}
    record LotCounts(Lot lot, Counts counts) {}

    Optional<Lot> lot(UUID workOrderId);
    Optional<Lot> lotByCode(String workOrderCode);
    void open(Lot lot);
    /** Every lot with its counts, whatever its state. */
    List<LotCounts> lots();
    /** Pieces with at least one inspection, by number. */
    List<PieceSummary> pieces(UUID workOrderId);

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
