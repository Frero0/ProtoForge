package it.protoforge.production.application;

import it.protoforge.production.domain.Planning.Availability;

/** Availability known to Production; simulated in TSK-09, replaced by the Maintenance projection in TSK-12. */
public interface MachineAvailability {
    Availability of(String machineId);
}
