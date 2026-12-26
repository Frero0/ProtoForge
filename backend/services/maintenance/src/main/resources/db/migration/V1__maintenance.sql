-- Stoppages and restorations of the machines, with the outbox of Maintenance (TSK-12, ADR-0009).

-- One row per machine, created with its first stoppage: commands on the same machine lock it, one at a time.
CREATE TABLE machines (
    machine_id varchar(32) PRIMARY KEY
);

-- A stoppage and its repair are one record: the restoration fills the last two columns.
CREATE TABLE stoppages (
    stoppage_id uuid PRIMARY KEY,
    machine_id varchar(32) NOT NULL,
    stoppage_number integer NOT NULL CHECK (stoppage_number >= 1),
    reason varchar(32) NOT NULL CHECK (reason IN ('BREAKDOWN', 'PLANNED_MAINTENANCE', 'OTHER')),
    description varchar(500) NOT NULL,
    stopped_at timestamp(6) with time zone NOT NULL,
    work_performed varchar(500),
    restored_at timestamp(6) with time zone,
    CONSTRAINT fk_stoppage_machine FOREIGN KEY (machine_id) REFERENCES machines (machine_id),
    CONSTRAINT uq_stoppage_number UNIQUE (machine_id, stoppage_number),
    CONSTRAINT ck_stoppage_restoration CHECK (
        (work_performed IS NULL AND restored_at IS NULL)
        OR (work_performed IS NOT NULL AND restored_at IS NOT NULL AND restored_at >= stopped_at))
);
-- At most one open stoppage for each machine, whatever the application does.
CREATE UNIQUE INDEX uq_open_stoppage ON stoppages (machine_id) WHERE restored_at IS NULL;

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
