package it.protoforge.production.application;

import it.protoforge.production.domain.Planning.Availability;

/** Availability known to Production. No stoppage received from Maintenance means an available machine. */
public interface MachineAvailability {
    Availability of(String machineId);
}
