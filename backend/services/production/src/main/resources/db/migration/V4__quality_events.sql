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

-- Inbox: events already processed, written in the transaction of their effects.
CREATE TABLE inbox_events (
    event_id uuid PRIMARY KEY,
    event_type varchar(64) NOT NULL,
    aggregate_id varchar(64) NOT NULL,
    aggregate_version bigint NOT NULL,
    result varchar(16) NOT NULL CHECK (result IN ('PROCESSING', 'APPLIED', 'SUPERSEDED', 'ALREADY_APPLIED')),
    received_at timestamp(6) with time zone NOT NULL
);
CREATE INDEX ix_inbox_aggregate ON inbox_events (event_type, aggregate_id, aggregate_version);

-- Projection of the outcomes recorded by Quality. A piece is saved with its first outcome; its row is the lock
-- shared by outcomes, decisions and completions. Its state derives from the last inspection and its rework.
CREATE TABLE inspected_pieces (
    piece_id varchar(44) PRIMARY KEY,
    work_order_id uuid NOT NULL,
    piece_number integer NOT NULL CHECK (piece_number >= 1),
    CONSTRAINT fk_inspected_piece_order FOREIGN KEY (work_order_id) REFERENCES work_orders (id),
    CONSTRAINT uq_inspected_piece_number UNIQUE (work_order_id, piece_number)
);
CREATE TABLE inspection_outcomes (
    inspection_id uuid PRIMARY KEY,
    piece_id varchar(44) NOT NULL,
    inspection_number integer NOT NULL CHECK (inspection_number >= 1),
    outcome varchar(8) NOT NULL,
    defect_code varchar(32),
    inspected_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT fk_outcome_piece FOREIGN KEY (piece_id) REFERENCES inspected_pieces (piece_id),
    CONSTRAINT uq_outcome_number UNIQUE (piece_id, inspection_number),
    CONSTRAINT ck_outcome_defect CHECK (
        (outcome = 'ACCEPTED' AND defect_code IS NULL) OR (outcome = 'REJECTED' AND defect_code IS NOT NULL))
);

-- Reworks decided by a person: at most one for each rejected inspection.
CREATE TABLE piece_reworks (
    rework_id uuid PRIMARY KEY,
    piece_id varchar(44) NOT NULL,
    inspection_number integer NOT NULL,
    requested_at timestamp(6) with time zone NOT NULL,
    completed_at timestamp(6) with time zone,
    CONSTRAINT uq_rework_inspection UNIQUE (piece_id, inspection_number),
    CONSTRAINT fk_rework_outcome FOREIGN KEY (piece_id, inspection_number)
        REFERENCES inspection_outcomes (piece_id, inspection_number),
    CONSTRAINT ck_rework_instants CHECK (completed_at >= requested_at)
);
