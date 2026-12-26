package it.protoforge.maintenance;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Contract files shared by the tests. */
final class Events {
    static final JsonMapper MAPPER = JsonMapper.builder().build();
    private Events() {}

    static JsonNode read(String path) { return MAPPER.readTree(ContractSchema.ROOT.resolve(path).toFile()); }
    static byte[] bytes(JsonNode event) { return MAPPER.writeValueAsBytes(event); }
}
