package it.protoforge.production.application;
import it.protoforge.production.domain.Materials.*;
import java.util.UUID;
public interface MaterialStore {
    Start begin(UUID order,UUID key);
    Attempt get(UUID order,UUID request);
    Start release(UUID order,UUID request);
    Attempt observe(Attempt expected,Decision decision,String cause);
}
