package it.protoforge.maintenance.application;

import it.protoforge.maintenance.domain.Stopping.Machine;
import java.util.List;

/** IDs and names of the machines, in the order of the registry owned by Production. */
public interface MachineCatalog {
    List<Machine> machines();
}
