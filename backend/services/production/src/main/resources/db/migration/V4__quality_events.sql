-- Events exchanged with Quality (TSK-10, ADR-0008). Only new empty tables: completions registered
-- before this migration have no event and do not open a lot.

-- Outbox: the exact message, written in the transaction of the fact and published later by the relay.
CREATE TABLE outbox_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id uuid NOT NULL,
    event_type varchar(64) NOT NULL,
    aggregate_id varchar(64) NOT NULL,
    aggregate_version bigint NOT NULL,
    body text NOT NULL,
    created_at timestamp(6) with time zone NOT NULL,
    attempts integer NOT NULL CHECK (attempts >= 0),
    next_attempt_at timestamp(6) with time zone NOT NULL,
    published_at timestamp(6) with time zone,
    CONSTRAINT uq_outbox_event UNIQUE (event_id),
    -- One event per fact, whatever the caller does.
    CONSTRAINT uq_outbox_fact UNIQUE (event_type, aggregate_id, aggregate_version)
);
CREATE INDEX ix_outbox_unpublished ON outbox_events (id) WHERE published_at IS NULL;
