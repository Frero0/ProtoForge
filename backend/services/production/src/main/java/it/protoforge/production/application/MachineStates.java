package it.protoforge.production.application;

import it.protoforge.production.domain.MachineStoppages.State;
import java.util.Map;

/** Projection of the machines, fed only by the events of Maintenance. */
public interface MachineStates {
    /** Machines with a row, by ID, for the reads: no lock and no write. A machine without a row was never stopped. */
    Map<String, State> known();
    /** For an event: creates the row if missing and locks it against commands and other events. The machine must exist in the registry. */
    State lockForEvent(String machineId);
    void save(State state);
}
