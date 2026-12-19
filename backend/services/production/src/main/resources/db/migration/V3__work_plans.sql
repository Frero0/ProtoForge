-- Work plan (TSK-09, ADR-0007). Rows are created by the first successful assignment:
-- no data migration for existing orders and no resource registry loaded here.
CREATE TABLE work_plan_operations (
    work_order_id uuid NOT NULL,
    sequence integer NOT NULL,
    status varchar(16) NOT NULL,
    version bigint NOT NULL,
    machine_id varchar(32),
    operator_id varchar(32),
    CONSTRAINT pk_work_plan_operations PRIMARY KEY (work_order_id, sequence),
    CONSTRAINT fk_work_plan_operation_snapshot FOREIGN KEY (work_order_id, sequence)
        REFERENCES work_order_operations (order_id, sequence),
    CONSTRAINT ck_work_plan_operation_state CHECK (
        (status = 'UNASSIGNED' AND version = 0 AND machine_id IS NULL AND operator_id IS NULL)
        OR (status = 'ASSIGNED' AND version >= 1 AND machine_id IS NOT NULL AND operator_id IS NOT NULL)
        OR (status = 'COMPLETED' AND version >= 2 AND machine_id IS NOT NULL AND operator_id IS NOT NULL))
);
-- Resource exclusivity across orders, enforced also under concurrency.
CREATE UNIQUE INDEX uq_work_plan_machine_assigned ON work_plan_operations (machine_id) WHERE status = 'ASSIGNED';
CREATE UNIQUE INDEX uq_work_plan_operator_assigned ON work_plan_operations (operator_id) WHERE status = 'ASSIGNED';
-- Only the first non-completed operation is assignable: at most one ASSIGNED per order.
CREATE UNIQUE INDEX uq_work_plan_order_assigned ON work_plan_operations (work_order_id) WHERE status = 'ASSIGNED';

CREATE TABLE work_plan_assignments (
    work_order_id uuid NOT NULL,
    sequence integer NOT NULL,
    operation_version bigint NOT NULL CHECK (operation_version >= 1),
    machine_id varchar(32) NOT NULL,
    operator_id varchar(32) NOT NULL,
    assigned_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT pk_work_plan_assignments PRIMARY KEY (work_order_id, sequence, operation_version),
    CONSTRAINT fk_work_plan_assignment_operation FOREIGN KEY (work_order_id, sequence)
        REFERENCES work_plan_operations (work_order_id, sequence)
);

CREATE TABLE work_plan_completions (
    id uuid PRIMARY KEY,
    work_order_id uuid NOT NULL,
    sequence integer NOT NULL,
    operation_version bigint NOT NULL CHECK (operation_version >= 2),
    machine_id varchar(32) NOT NULL,
    operator_id varchar(32) NOT NULL,
    completed_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT uq_work_plan_completion_operation UNIQUE (work_order_id, sequence),
    CONSTRAINT fk_work_plan_completion_operation FOREIGN KEY (work_order_id, sequence)
        REFERENCES work_plan_operations (work_order_id, sequence)
);
