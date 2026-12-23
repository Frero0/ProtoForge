package it.protoforge.maintenance.infrastructure.demo;

import it.protoforge.maintenance.application.MachineCatalog;
import it.protoforge.maintenance.domain.Stopping.Machine;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Machines of the registry packaged from contracts/work-planning/: operation codes and operators are not read. */
@Component
public class LocalMachineCatalog implements MachineCatalog {
    private final List<Machine> machines = new ArrayList<>();

    public LocalMachineCatalog(JsonMapper mapper) throws IOException {
        var ids = new HashSet<String>();
        try (var input = new ClassPathResource("demo/work-planning-demo-data.json").getInputStream()) {
            for (var m : mapper.readTree(input).get("machines")) {
                String id = text(m, "id");
                // A malformed registry stops the startup instead of producing ambiguous references.
                if (!id.matches("[A-Z0-9][A-Z0-9-]{0,31}") || !ids.add(id)) throw new IllegalStateException("Anagrafica non valida: " + id);
                machines.add(new Machine(id, text(m, "name")));
            }
        }
        if (machines.isEmpty()) throw new IllegalStateException("Anagrafica non valida: nessuna macchina");
    }

    @Override public List<Machine> machines() { return Collections.unmodifiableList(machines); }

    private static String text(JsonNode node, String field) {
        var value = node.get(field);
        if (value == null || !value.isString() || value.asString().isEmpty()) throw new IllegalStateException("Anagrafica non valida: " + field);
        return value.asString();
    }
}
