package it.protoforge.production.infrastructure.persistence;

import it.protoforge.production.application.MachineStates;
import it.protoforge.production.domain.MachineStoppages.State;
import jakarta.persistence.EntityManager;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Repository
@Transactional(propagation = Propagation.MANDATORY)
public class JpaMachineStates implements MachineStates {
    private final EntityManager em;
    public JpaMachineStates(EntityManager em) { this.em = em; }

    @Override public Map<String, State> known() {
        return em.createQuery("select m from MachineStateEntity m", MachineStateEntity.class).getResultStream()
                .map(MachineStateEntity::toDomain).collect(Collectors.toMap(State::machineId, s -> s));
    }

    // FOR KEY SHARE would not be enough: it does not conflict with an UPDATE of the other columns.
    @Override public State lockForCommand(String machineId) { return lock(machineId, "FOR SHARE"); }
    @Override public State lockForEvent(String machineId) { return lock(machineId, "FOR UPDATE"); }

    @Override public void save(State state) { em.find(MachineStateEntity.class, state.machineId()).apply(state); em.flush(); }

    // ADR-0009 §9: a lock on a missing row blocks nothing, so a neutral row is created first. The INSERT waits for a
    // concurrent one; in READ COMMITTED the locking read that follows sees what the other transaction committed.
    private State lock(String machineId, String mode) {
        em.createNativeQuery("INSERT INTO machine_states (machine_id, version) VALUES (:m, 0) ON CONFLICT DO NOTHING").setParameter("m", machineId).executeUpdate();
        var row = em.createNativeQuery("SELECT * FROM machine_states WHERE machine_id = :m " + mode, MachineStateEntity.class).setParameter("m", machineId);
        return ((MachineStateEntity) row.getSingleResult()).toDomain();
    }
}
