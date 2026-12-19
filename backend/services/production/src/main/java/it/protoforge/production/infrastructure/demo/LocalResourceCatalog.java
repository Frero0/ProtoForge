package it.protoforge.production.infrastructure.demo;

import it.protoforge.production.application.ResourceCatalog;
import it.protoforge.production.domain.Planning.Machine;
import it.protoforge.production.domain.Planning.Operator;
import java.io.IOException;
import java.util.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Simulated registry read from the dataset packaged from contracts/work-planning/. */
@Component
public class LocalResourceCatalog implements ResourceCatalog {
    static final String DATASET = "demo/work-planning-demo-data.json";
    private final List<Machine> machines = new ArrayList<>();
    private final List<Operator> operators = new ArrayList<>();

    public LocalResourceCatalog(JsonMapper mapper) throws IOException {
        JsonNode data = read(mapper);
        var ids = new HashSet<String>();
        for (var m : data.get("machines")) machines.add(new Machine(id(m, ids), text(m, "name"), codes(m, "operationCodes")));
        for (var o : data.get("operators")) operators.add(new Operator(id(o, ids), text(o, "name"), codes(o, "qualifiedCodes")));
    }

    static JsonNode read(JsonMapper mapper) throws IOException {
        try (var input = new ClassPathResource(DATASET).getInputStream()) { return mapper.readTree(input); }
    }

    @Override public List<Machine> machines() { return Collections.unmodifiableList(machines); }
    @Override public List<Operator> operators() { return Collections.unmodifiableList(operators); }

    // A malformed registry stops the startup instead of producing ambiguous references.
    private static String id(JsonNode node, Set<String> ids) {
        String id = text(node, "id");
        if (!id.matches("[A-Z0-9][A-Z0-9-]{0,31}") || !ids.add(id)) throw new IllegalStateException("Anagrafica non valida: " + id);
        return id;
    }
    private static String text(JsonNode node, String field) {
        var value = node.get(field);
        if (value == null || !value.isTextual() || value.asString().isEmpty()) throw new IllegalStateException("Anagrafica non valida: " + field);
        return value.asString();
    }
    private static List<String> codes(JsonNode node, String field) {
        var values = node.get(field);
        if (values == null || !values.isArray() || values.isEmpty()) throw new IllegalStateException("Anagrafica non valida: " + field);
        var codes = new LinkedHashSet<String>();
        for (var v : values) {
            if (!v.isTextual() || v.asString().isEmpty() || !codes.add(v.asString())) throw new IllegalStateException("Anagrafica non valida: " + field);
        }
        return List.copyOf(codes);
    }
}
