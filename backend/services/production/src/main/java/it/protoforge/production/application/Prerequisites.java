package it.protoforge.production.application;

import it.protoforge.production.domain.WorkOrder;

public interface Prerequisites {
    record Snapshots(WorkOrder.Specification specification, WorkOrder.Quote quote) {}
    Snapshots resolve(CreateOrder command);
}
