CREATE TABLE work_orders (
    id uuid PRIMARY KEY,
    code varchar(32) NOT NULL,
    quantity integer NOT NULL CHECK (quantity > 0),
    status varchar(16) NOT NULL CHECK (status = 'CREATED'),
    created_at timestamp(6) with time zone NOT NULL,
    specification_id varchar(64) NOT NULL,
    specification_revision integer NOT NULL CHECK (specification_revision > 0),
    title varchar(255) NOT NULL,
    material_code varchar(64) NOT NULL,
    tolerances varchar(1024) NOT NULL,
    quote_id varchar(64) NOT NULL,
    quote_status varchar(16) NOT NULL CHECK (quote_status = 'ACCEPTED'),
    quote_quantity integer NOT NULL CHECK (quote_quantity = quantity),
    CONSTRAINT uq_work_orders_code UNIQUE (code)
);
CREATE TABLE work_order_operations (
    order_id uuid NOT NULL REFERENCES work_orders(id),
    sequence integer NOT NULL CHECK (sequence > 0),
    code varchar(64) NOT NULL,
    description varchar(1024) NOT NULL,
    PRIMARY KEY (order_id, sequence)
);
