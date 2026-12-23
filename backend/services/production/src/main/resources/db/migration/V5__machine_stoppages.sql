-- Stoppages received from Maintenance (TSK-12, ADR-0009). Only a new empty table: no row means an available machine.

-- Projection: one row for each machine named by an event or requested by a command. The version is the one of the
-- last event applied, common to stoppages (2n-1) and restorations (2n): odd means stopped, even available.
CREATE TABLE machine_states (
    machine_id varchar(32) PRIMARY KEY,
    version bigint NOT NULL,
    stoppage_id uuid,
    reason varchar(32),
    stopped_at timestamp(6) with time zone,
    restored_at timestamp(6) with time zone,
    CONSTRAINT ck_machine_state CHECK (
        (version = 0 AND stoppage_id IS NULL AND reason IS NULL AND stopped_at IS NULL AND restored_at IS NULL)
        OR (version > 0 AND version % 2 = 1 AND stoppage_id IS NOT NULL AND reason IS NOT NULL AND stopped_at IS NOT NULL AND restored_at IS NULL)
        OR (version > 0 AND version % 2 = 0 AND stoppage_id IS NOT NULL AND reason IS NULL AND stopped_at IS NULL AND restored_at IS NOT NULL))
);
