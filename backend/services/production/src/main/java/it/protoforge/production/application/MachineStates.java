package it.protoforge.production.application;

import it.protoforge.production.domain.MachineStoppages.State;
import java.util.Map;

/** Projection of the machines, fed only by the events of Maintenance. */
public interface MachineStates {
    /** Machines with a row, by ID, for the reads: no lock and no write. A machine without a row was never stopped. */
    Map<String, State> known();
    /**
     * For a command: creates the row if missing and locks it in share mode until the end of the transaction. An event on
     * the same machine waits, other commands do not. The machine must exist in the registry.
     */
    State lockForCommand(String machineId);
    /** For an event: the same, but against commands and other events. */
    State lockForEvent(String machineId);
    void save(State state);
}
