package it.protoforge.production.application;

import it.protoforge.production.domain.Planning.Machine;
import it.protoforge.production.domain.Planning.Operator;
import java.util.List;

/** Simulated registry of machines and operators owned by Production. */
public interface ResourceCatalog {
    List<Machine> machines();
    List<Operator> operators();
}
