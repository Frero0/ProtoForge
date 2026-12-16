package it.protoforge.production.infrastructure.demo;

import it.protoforge.production.application.MachineAvailability;
import it.protoforge.production.domain.Planning.Availability;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Simulated availability of the dataset: in TSK-09 a stopped machine stays stopped. */
@Component
public class SimulatedMachineAvailability implements MachineAvailability {
    private final Map<String, Availability> availability = new HashMap<>();

    public SimulatedMachineAvailability(JsonMapper mapper) throws IOException {
        for (var m : LocalResourceCatalog.read(mapper).get("machines")) {
            availability.put(m.get("id").asString(), Availability.valueOf(m.get("simulatedAvailability").asString()));
        }
    }

    @Override public Availability of(String machineId) {
        var value = availability.get(machineId);
        if (value == null) throw new IllegalArgumentException("Macchina sconosciuta: " + machineId);
        return value;
    }
}
