package it.protoforge.production.infrastructure.demo;

import it.protoforge.production.application.MachineAvailability;
import it.protoforge.production.domain.Planning.Availability;
import org.springframework.stereotype.Component;

/** No event received from Maintenance means an available machine; the projection of the stoppages replaces it. */
@Component
public class AllMachinesAvailable implements MachineAvailability {
    @Override public Availability of(String machineId) { return Availability.AVAILABLE; }
}
