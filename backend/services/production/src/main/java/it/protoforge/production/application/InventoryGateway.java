package it.protoforge.production.application;
import it.protoforge.production.domain.Materials.*;
public interface InventoryGateway {
    record Observation(Decision decision,String cause,boolean absent){}
    Observation reserve(Attempt attempt);
    Observation get(Attempt attempt);
    Observation release(Attempt attempt);
}
