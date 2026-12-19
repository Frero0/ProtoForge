-- Lots, pieces and inspections of Quality, with its inbox and outbox (TSK-10, ADR-0008).

-- Every completed operation received from Production: recognizes the same fact under another eventId.
CREATE TABLE operation_completions (
    completion_id uuid PRIMARY KEY,
    work_order_id uuid NOT NULL,
    sequence integer NOT NULL CHECK (sequence >= 1),
    work_order_code varchar(32) NOT NULL,
    quantity integer NOT NULL CHECK (quantity >= 1),
    operation_code varchar(64) NOT NULL,
    operation_version bigint NOT NULL CHECK (operation_version >= 2),
    completed_at timestamp(6) with time zone NOT NULL,
    machine_id varchar(32) NOT NULL,
    operator_id varchar(32) NOT NULL,
    last_operation boolean NOT NULL,
    CONSTRAINT uq_completion_operation UNIQUE (work_order_id, sequence)
);

CREATE TABLE lots (
    work_order_id uuid PRIMARY KEY,
    work_order_code varchar(32) NOT NULL,
    quantity integer NOT NULL CHECK (quantity >= 1),
    opened_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT uq_lot_code UNIQUE (work_order_code)
);

-- A piece is saved by its first inspection, in the same transaction.
CREATE TABLE pieces (
    piece_id varchar(44) PRIMARY KEY,
    work_order_id uuid NOT NULL,
    piece_number integer NOT NULL CHECK (piece_number >= 1),
    status varchar(24) NOT NULL,
    inspection_count integer NOT NULL,
    CONSTRAINT fk_piece_lot FOREIGN KEY (work_order_id) REFERENCES lots (work_order_id),
    CONSTRAINT uq_piece_number UNIQUE (work_order_id, piece_number),
    CONSTRAINT ck_piece_state CHECK (
        (status = 'AWAITING_INSPECTION' AND inspection_count = 0)
        OR (status IN ('ACCEPTED', 'REJECTED', 'AWAITING_REINSPECTION') AND inspection_count >= 1))
);

CREATE TABLE inspections (
    inspection_id uuid PRIMARY KEY,
    piece_id varchar(44) NOT NULL,
    inspection_number integer NOT NULL CHECK (inspection_number >= 1),
    outcome varchar(8) NOT NULL,
    defect_code varchar(32),
    notes varchar(500),
    inspected_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT fk_inspection_piece FOREIGN KEY (piece_id) REFERENCES pieces (piece_id),
    CONSTRAINT uq_inspection_number UNIQUE (piece_id, inspection_number),
    CONSTRAINT ck_inspection_outcome CHECK (
        (outcome = 'ACCEPTED' AND defect_code IS NULL) OR (outcome = 'REJECTED' AND defect_code IS NOT NULL))
);

-- Reworks completed by Production: at most one for each rejected inspection.
CREATE TABLE completed_reworks (
    rework_id uuid PRIMARY KEY,
    piece_id varchar(44) NOT NULL,
    inspection_number integer NOT NULL,
    completed_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT uq_rework_inspection UNIQUE (piece_id, inspection_number),
    CONSTRAINT fk_rework_inspection FOREIGN KEY (piece_id, inspection_number)
        REFERENCES inspections (piece_id, inspection_number)
);

-- Inbox: events already processed, written in the transaction of their effects.
CREATE TABLE inbox_events (
    event_id uuid PRIMARY KEY,
    event_type varchar(64) NOT NULL,
    aggregate_id varchar(64) NOT NULL,
    aggregate_version bigint NOT NULL,
    result varchar(16) NOT NULL CHECK (result IN ('PROCESSING', 'APPLIED', 'RECORDED', 'SUPERSEDED', 'ALREADY_APPLIED')),
    received_at timestamp(6) with time zone NOT NULL
);
CREATE INDEX ix_inbox_aggregate ON inbox_events (event_type, aggregate_id, aggregate_version);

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
    CONSTRAINT uq_outbox_fact UNIQUE (event_type, aggregate_id, aggregate_version)
);
CREATE INDEX ix_outbox_pending ON outbox_events (published_at, id);
