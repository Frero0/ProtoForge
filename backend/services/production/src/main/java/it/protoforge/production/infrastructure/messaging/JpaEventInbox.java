package it.protoforge.production.infrastructure.messaging;

import it.protoforge.production.application.EventInbox;
import it.protoforge.production.application.IncomingEvents.Incoming;
import it.protoforge.production.application.IncomingEvents.Result;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.OptionalLong;
import java.util.UUID;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Repository
@Transactional(propagation = Propagation.MANDATORY)
public class JpaEventInbox implements EventInbox {
    private final EntityManager em;
    public JpaEventInbox(EntityManager em) { this.em = em; }

    // The primary key decides between two consumers: the second waits for the first, then finds the event processed.
    @Override public boolean claim(Incoming<?> event) {
        return em.createNativeQuery("INSERT INTO inbox_events (event_id, event_type, aggregate_id, aggregate_version, result, received_at) "
                        + "VALUES (:id, :type, :aggregate, :version, 'PROCESSING', :now) ON CONFLICT DO NOTHING")
                .setParameter("id", event.eventId()).setParameter("type", event.eventType())
                .setParameter("aggregate", event.aggregateId()).setParameter("version", event.aggregateVersion())
                .setParameter("now", Instant.now().truncatedTo(ChronoUnit.MICROS)).executeUpdate() == 1;
    }

    @Override public OptionalLong lastVersion(Incoming<?> event) {
        var max = (Number) em.createNativeQuery("SELECT max(aggregate_version) FROM inbox_events "
                        + "WHERE event_type = :type AND aggregate_id = :aggregate AND event_id <> :id")
                .setParameter("type", event.eventType()).setParameter("aggregate", event.aggregateId())
                .setParameter("id", event.eventId()).getSingleResult();
        return max == null ? OptionalLong.empty() : OptionalLong.of(max.longValue());
    }

    @Override public void record(UUID eventId, Result result) {
        em.createNativeQuery("UPDATE inbox_events SET result = :result WHERE event_id = :id")
                .setParameter("result", result.name()).setParameter("id", eventId).executeUpdate();
    }
}
