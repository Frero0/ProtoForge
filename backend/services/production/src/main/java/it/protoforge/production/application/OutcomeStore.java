package it.protoforge.production.application;

import it.protoforge.production.application.IncomingEvents.InspectionRecorded;
import it.protoforge.production.domain.Outcomes.*;
import it.protoforge.production.domain.WorkOrder;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OutcomeStore {
    /** Pieces with at least one outcome, by number. */
    List<Piece> pieces(UUID workOrderId);
    /** The piece with its row lock, if it has an outcome. */
    Optional<Piece> lockPiece(String pieceId);
    /** The piece with its row lock, saved now if this is its first outcome; idempotent under concurrency. */
    Piece lockOrCreatePiece(WorkOrder order, int number);
    Optional<InspectionRecorded> outcome(UUID inspectionId);
    void saveOutcome(String pieceId, Inspection inspection);
    /** Saves a decision or its completion. */
    void saveRework(String pieceId, Rework rework);
}
