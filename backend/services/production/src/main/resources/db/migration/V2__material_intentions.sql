CREATE TABLE material_demands (
 work_order_id uuid PRIMARY KEY REFERENCES work_orders(id),
 snapshot text NOT NULL
);
CREATE TABLE material_attempts (
 id uuid PRIMARY KEY,
 client_key uuid NOT NULL UNIQUE,
 work_order_id uuid NOT NULL REFERENCES material_demands(work_order_id),
 status varchar(16) NOT NULL CHECK (status IN ('PENDING','UNKNOWN','RESERVED','REJECTED','RELEASE_PENDING','RELEASED')),
 state text NOT NULL
);
CREATE UNIQUE INDEX uq_production_active_material_order ON material_attempts(work_order_id) WHERE status NOT IN ('REJECTED','RELEASED');
