package it.protoforge.maintenance.infrastructure.messaging;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name = "outbox_events")
class OutboxEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "event_id", nullable = false) UUID eventId;
    @Column(name = "event_type", nullable = false, length = 64) String eventType;
    @Column(name = "aggregate_id", nullable = false, length = 64) String aggregateId;
    @Column(name = "aggregate_version", nullable = false) long aggregateVersion;
    @Column(nullable = false, columnDefinition = "text") String body;
    @Column(name = "created_at", nullable = false) Instant createdAt;
    @Column(nullable = false) int attempts;
    @Column(name = "next_attempt_at", nullable = false) Instant nextAttemptAt;
    @Column(name = "published_at") Instant publishedAt;
    protected OutboxEntity() {}
}
