CREATE TABLE material_stock (
 material_code varchar(64) PRIMARY KEY,
 unit varchar(3) NOT NULL CHECK (unit IN ('PCE','KG')),
 on_hand numeric(18,3) NOT NULL CHECK (on_hand >= 0),
 reserved numeric(18,3) NOT NULL CHECK (reserved >= 0 AND reserved <= on_hand),
 CHECK (unit <> 'PCE' OR (trunc(on_hand)=on_hand AND trunc(reserved)=reserved))
);
CREATE TABLE reservation_requests (
 id uuid PRIMARY KEY,
 owner varchar(256) NOT NULL,
 work_order_id uuid NOT NULL,
 payload text NOT NULL,
 decision text NOT NULL,
 status varchar(16) NOT NULL CHECK (status IN ('RESERVED','REJECTED','RELEASED'))
);
CREATE UNIQUE INDEX uq_inventory_active_order ON reservation_requests(work_order_id) WHERE status='RESERVED';
