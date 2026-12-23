package it.protoforge.maintenance.infrastructure.persistence;

import it.protoforge.maintenance.application.StoppageStore;
import it.protoforge.maintenance.domain.Stopping.Ledger;
import it.protoforge.maintenance.domain.Stopping.Stoppage;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Repository;

@Repository
public class JpaStoppageStore implements StoppageStore {
    private final EntityManager em;
    public JpaStoppageStore(EntityManager em) { this.em = em; }

    // ADR-0009 §9: a lock on a missing row blocks nothing, so the row is created first. A concurrent first command
    // waits on the INSERT, then on the lock. In READ COMMITTED the reads that follow see what the other one committed.
    @Override public Ledger lock(String machineId, int number) {
        em.createNativeQuery("INSERT INTO machines (machine_id) VALUES (:m) ON CONFLICT DO NOTHING").setParameter("m", machineId).executeUpdate();
        em.createNativeQuery("SELECT machine_id FROM machines WHERE machine_id = :m FOR UPDATE", String.class).setParameter("m", machineId).getSingleResult();
        var found = em.createQuery("select s from StoppageEntity s where s.machineId = :m and (s.number = :n or s.number = "
                        + "(select max(l.number) from StoppageEntity l where l.machineId = :m)) order by s.number", StoppageEntity.class)
                .setParameter("m", machineId).setParameter("n", number).getResultStream().map(StoppageEntity::toDomain).toList();
        return new Ledger(machineId, found.stream().filter(s -> s.number() == number).findFirst().orElse(null),
                found.isEmpty() ? null : found.getLast());
    }

    @Override public void saveStoppage(Stoppage stoppage) { em.persist(new StoppageEntity(stoppage)); em.flush(); }

    @Override public void saveRestoration(Stoppage stoppage) {
        var row = em.find(StoppageEntity.class, stoppage.id());
        row.workPerformed = stoppage.restoration().workPerformed(); row.restoredAt = stoppage.restoration().restoredAt();
        em.flush();
    }

    @Override public Map<String, Stoppage> last() {
        return em.createQuery("select s from StoppageEntity s where s.number = "
                        + "(select max(l.number) from StoppageEntity l where l.machineId = s.machineId)", StoppageEntity.class)
                .getResultStream().map(StoppageEntity::toDomain).collect(Collectors.toMap(Stoppage::machineId, s -> s));
    }

    @Override public List<Stoppage> history(String machineId) {
        return em.createQuery("select s from StoppageEntity s where s.machineId = :m order by s.number", StoppageEntity.class)
                .setParameter("m", machineId).getResultStream().map(StoppageEntity::toDomain).toList();
    }
}
