package it.protoforge.production.infrastructure.persistence;

import it.protoforge.production.application.IncomingEvents.InspectionRecorded;
import it.protoforge.production.application.OutcomeStore;
import it.protoforge.production.domain.Outcomes.*;
import it.protoforge.production.domain.PieceIdentity;
import it.protoforge.production.domain.WorkOrder;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.*;
import org.springframework.stereotype.Repository;

@Repository
public class JpaOutcomeStore implements OutcomeStore {
    private final EntityManager em;
    public JpaOutcomeStore(EntityManager em) { this.em = em; }

    @Override public List<Piece> pieces(UUID workOrderId) {
        var inspections = new HashMap<String, List<Inspection>>();
        for (var i : em.createQuery("select i from OutcomeEntity i join InspectedPieceEntity p on p.pieceId = i.pieceId "
                + "where p.workOrderId = :o order by i.number", OutcomeEntity.class).setParameter("o", workOrderId).getResultList()) {
            inspections.computeIfAbsent(i.pieceId, k -> new ArrayList<>()).add(i.toDomain());
        }
        var reworks = new HashMap<String, List<Rework>>();
        for (var r : em.createQuery("select r from PieceReworkEntity r join InspectedPieceEntity p on p.pieceId = r.pieceId "
                + "where p.workOrderId = :o order by r.inspectionNumber", PieceReworkEntity.class).setParameter("o", workOrderId).getResultList()) {
            reworks.computeIfAbsent(r.pieceId, k -> new ArrayList<>()).add(r.toDomain());
        }
        return em.createQuery("select p from InspectedPieceEntity p where p.workOrderId = :o order by p.number", InspectedPieceEntity.class)
                .setParameter("o", workOrderId).getResultStream()
                .map(p -> new Piece(p.pieceId, workOrderId, inspections.get(p.pieceId), reworks.getOrDefault(p.pieceId, List.of()))).toList();
    }

    // Outcomes and reworks are read after the lock, so they include what the previous holder committed.
    @Override public Optional<Piece> lockPiece(String pieceId) {
        return Optional.ofNullable(em.find(InspectedPieceEntity.class, pieceId, LockModeType.PESSIMISTIC_WRITE)).map(p -> new Piece(pieceId, p.workOrderId,
                em.createQuery("select i from OutcomeEntity i where i.pieceId = :p order by i.number", OutcomeEntity.class)
                        .setParameter("p", pieceId).getResultStream().map(OutcomeEntity::toDomain).toList(),
                em.createQuery("select r from PieceReworkEntity r where r.pieceId = :p order by r.inspectionNumber", PieceReworkEntity.class)
                        .setParameter("p", pieceId).getResultStream().map(PieceReworkEntity::toDomain).toList()));
    }

    // A refused event rolls the new row back with the rest of the transaction: no piece is left without an outcome.
    @Override public Piece lockOrCreatePiece(WorkOrder order, int number) {
        String pieceId = PieceIdentity.id(order.code(), order.quantity(), number);
        em.createNativeQuery("INSERT INTO inspected_pieces (piece_id, work_order_id, piece_number) VALUES (:p, :o, :n) ON CONFLICT DO NOTHING")
                .setParameter("p", pieceId).setParameter("o", order.id()).setParameter("n", number).executeUpdate();
        return lockPiece(pieceId).orElseThrow(() -> new IllegalStateException("Pezzo non salvato " + pieceId));
    }

    @Override public Optional<InspectionRecorded> outcome(UUID inspectionId) {
        return em.createQuery("select i, o.id, o.code from OutcomeEntity i join InspectedPieceEntity p on p.pieceId = i.pieceId "
                        + "join OrderEntity o on o.id = p.workOrderId where i.id = :i", Object[].class)
                .setParameter("i", inspectionId).getResultStream().findFirst().map(r -> {
                    var i = (OutcomeEntity) r[0];
                    return new InspectionRecorded((UUID) r[1], (String) r[2], i.pieceId, i.toDomain());
                });
    }
    @Override public void saveOutcome(String pieceId, Inspection inspection) { em.persist(new OutcomeEntity(pieceId, inspection)); em.flush(); }
    @Override public void saveRework(String pieceId, Rework rework) { em.merge(new PieceReworkEntity(pieceId, rework)); em.flush(); }
}
