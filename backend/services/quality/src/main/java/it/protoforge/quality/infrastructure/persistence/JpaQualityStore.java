package it.protoforge.quality.infrastructure.persistence;

import it.protoforge.quality.application.IncomingEvents.OperationCompleted;
import it.protoforge.quality.application.IncomingEvents.ReworkCompleted;
import it.protoforge.quality.application.QualityStore;
import it.protoforge.quality.domain.Inspecting.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class JpaQualityStore implements QualityStore {
    private final EntityManager em;
    public JpaQualityStore(EntityManager em) { this.em = em; }

    @Override public Optional<Lot> lot(UUID workOrderId) {
        return Optional.ofNullable(em.find(LotEntity.class, workOrderId)).map(LotEntity::toDomain);
    }
    @Override public Optional<Lot> lotByCode(String workOrderCode) {
        return em.createQuery("select l from LotEntity l where l.workOrderCode = :c", LotEntity.class)
                .setParameter("c", workOrderCode).getResultStream().findFirst().map(LotEntity::toDomain);
    }
    @Override public void open(Lot lot) { em.persist(new LotEntity(lot)); em.flush(); }

    // One query, hence one snapshot: pieces never inspected have no row and are derived from the quantity.
    @Override public List<LotCounts> lots() {
        return em.createQuery("select l, sum(case when p.status = 'ACCEPTED' then 1 else 0 end), "
                        + "sum(case when p.status = 'REJECTED' then 1 else 0 end), "
                        + "sum(case when p.status = 'AWAITING_REINSPECTION' then 1 else 0 end) "
                        + "from LotEntity l left join PieceEntity p on p.workOrderId = l.workOrderId group by l", Object[].class)
                .getResultStream().map(r -> {
                    var lot = ((LotEntity) r[0]).toDomain();
                    return new LotCounts(lot, Counts.of(lot.quantity(), number(r[1]), number(r[2]), number(r[3])));
                }).toList();
    }
    private static int number(Object value) { return ((Number) value).intValue(); }

    @Override public List<PieceSummary> pieces(UUID workOrderId) {
        return em.createQuery("select p from PieceEntity p where p.workOrderId = :o order by p.number", PieceEntity.class)
                .setParameter("o", workOrderId).getResultStream()
                .map(p -> new PieceSummary(p.pieceId, PieceStatus.valueOf(p.status), p.inspectionCount)).toList();
    }

    // One query, hence one snapshot, however many lots there are.
    @Override public List<FinishedLot> finishedLots() {
        return em.createQuery("select l, max(i.inspectedAt) from LotEntity l join PieceEntity p on p.workOrderId = l.workOrderId "
                        + "join InspectionEntity i on i.pieceId = p.pieceId "
                        + "where l.quantity = (select count(a) from PieceEntity a where a.workOrderId = l.workOrderId and a.status = 'ACCEPTED') "
                        + "group by l", Object[].class)
                .getResultStream().map(r -> new FinishedLot(((LotEntity) r[0]).toDomain(), (Instant) r[1])).toList();
    }

    @Override public ReportSize reportSize(UUID workOrderId) {
        var r = em.createQuery("select coalesce(sum(case when p.status = 'ACCEPTED' then 1 else 0 end), 0), coalesce(sum(p.inspectionCount), 0) "
                + "from PieceEntity p where p.workOrderId = :o", Object[].class).setParameter("o", workOrderId).getSingleResult();
        return new ReportSize(((Number) r[0]).longValue(), ((Number) r[1]).longValue());
    }

    @Override public List<ReportedPiece> reportedPieces(UUID workOrderId) {
        var pieces = new LinkedHashMap<String, List<ReportedInspection>>();
        em.createQuery("select i, r.completedAt from InspectionEntity i join PieceEntity p on p.pieceId = i.pieceId "
                        + "left join ReworkEntity r on r.pieceId = i.pieceId and r.inspectionNumber = i.number "
                        + "where p.workOrderId = :o order by p.number, i.number", Object[].class)
                .setParameter("o", workOrderId).getResultStream().forEach(r -> {
                    var i = (InspectionEntity) r[0];
                    pieces.computeIfAbsent(i.pieceId, id -> new ArrayList<>()).add(new ReportedInspection(i.toDomain(), (Instant) r[1]));
                });
        return pieces.entrySet().stream().map(p -> new ReportedPiece(p.getKey(), List.copyOf(p.getValue()))).toList();
    }

    @Override public Optional<Piece> piece(String pieceId) { return Optional.ofNullable(em.find(PieceEntity.class, pieceId)).map(this::toDomain); }
    @Override public Optional<Piece> lockPiece(String pieceId) {
        return Optional.ofNullable(em.find(PieceEntity.class, pieceId, LockModeType.PESSIMISTIC_WRITE)).map(this::toDomain);
    }

    // A concurrent first inspection waits here for the other transaction, then finds its piece. A refused command
    // rolls the new row back with the rest of the transaction.
    @Override public Piece lockOrCreatePiece(Lot lot, int number) {
        String pieceId = lot.pieceId(number);
        em.createNativeQuery("INSERT INTO pieces (piece_id, work_order_id, piece_number, status, inspection_count) "
                        + "VALUES (:p, :o, :n, 'AWAITING_INSPECTION', 0) ON CONFLICT DO NOTHING")
                .setParameter("p", pieceId).setParameter("o", lot.workOrderId()).setParameter("n", number).executeUpdate();
        return lockPiece(pieceId).orElseThrow(() -> new IllegalStateException("Pezzo non salvato " + pieceId));
    }

    @Override public void saveInspection(Piece piece) {
        var row = em.find(PieceEntity.class, piece.pieceId());
        row.status = piece.status().name(); row.inspectionCount = piece.inspections().size();
        em.persist(new InspectionEntity(piece.pieceId(), piece.last()));
        em.flush();
    }

    private Piece toDomain(PieceEntity p) {
        var history = em.createQuery("select i from InspectionEntity i where i.pieceId = :p order by i.number", InspectionEntity.class)
                .setParameter("p", p.pieceId).getResultStream().map(InspectionEntity::toDomain).toList();
        return new Piece(p.pieceId, p.workOrderId, PieceStatus.valueOf(p.status), history);
    }

    @Override public Optional<OperationCompleted> completion(UUID completionId) {
        return Optional.ofNullable(em.find(CompletionEntity.class, completionId)).map(CompletionEntity::toFact);
    }
    @Override public List<OperationCompleted> completions(UUID workOrderId) {
        return em.createQuery("select c from CompletionEntity c where c.workOrderId = :o", CompletionEntity.class)
                .setParameter("o", workOrderId).getResultStream().map(CompletionEntity::toFact).toList();
    }
    @Override public void saveCompletion(OperationCompleted completion) { em.persist(new CompletionEntity(completion)); em.flush(); }

    @Override public Optional<ReworkCompleted> rework(UUID reworkId) {
        return em.createQuery("select r, l from ReworkEntity r join PieceEntity p on p.pieceId = r.pieceId "
                        + "join LotEntity l on l.workOrderId = p.workOrderId where r.id = :r", Object[].class)
                .setParameter("r", reworkId).getResultStream().findFirst().map(row -> {
                    var r = (ReworkEntity) row[0]; var l = (LotEntity) row[1];
                    return new ReworkCompleted(l.workOrderId, l.workOrderCode, r.pieceId, r.id, r.inspectionNumber, r.completedAt);
                });
    }
    @Override public void saveRework(ReworkCompleted rework) {
        em.persist(new ReworkEntity(rework));
        em.find(PieceEntity.class, rework.pieceId()).status = PieceStatus.AWAITING_REINSPECTION.name();
        em.flush();
    }
}
