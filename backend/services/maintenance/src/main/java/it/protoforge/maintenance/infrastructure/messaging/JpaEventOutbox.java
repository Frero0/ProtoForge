package it.protoforge.maintenance.infrastructure.messaging;

import it.protoforge.maintenance.application.EventOutbox;
import it.protoforge.maintenance.application.MaintenanceEvents.Event;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Repository
@Transactional(propagation = Propagation.MANDATORY)
public class JpaEventOutbox implements EventOutbox {
    private final EntityManager em;
    private final JsonMapper mapper;
    public JpaEventOutbox(EntityManager em, JsonMapper mapper) { this.em = em; this.mapper = mapper; }

    @Override public void append(Event event) {
        var row = new OutboxEntity();
        row.eventId = event.eventId(); row.eventType = event.eventType();
        row.aggregateId = event.aggregateId(); row.aggregateVersion = event.aggregateVersion();
        row.body = mapper.writeValueAsString(event);
        row.createdAt = now(); row.nextAttemptAt = row.createdAt;
        em.persist(row);
        em.flush();
    }

    /** Rows due for publication, locked until the end of the transaction; rows held by another relay are skipped. */
    List<OutboxEntity> claim(int limit) {
        return em.createNativeQuery("SELECT * FROM outbox_events WHERE published_at IS NULL AND next_attempt_at <= :now "
                + "ORDER BY id LIMIT :limit FOR UPDATE SKIP LOCKED", OutboxEntity.class)
                .setParameter("now", now()).setParameter("limit", limit).getResultList();
    }

    void published(OutboxEntity row) {
        row.attempts++; row.publishedAt = now();
        em.flush();
    }

    /** 1, 2, 4… seconds up to 30, without an expiry: an unpublished event is never abandoned. */
    void failed(OutboxEntity row) {
        row.nextAttemptAt = now().plusSeconds(Math.min(30, 1L << Math.min(row.attempts, 5)));
        row.attempts++;
        em.flush();
    }

    private static Instant now() { return Instant.now().truncatedTo(ChronoUnit.MICROS); }
}
