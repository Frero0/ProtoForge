package it.protoforge.maintenance;

import static org.assertj.core.api.Assertions.assertThat;

import au.com.dius.pact.core.model.DefaultPactReader;
import au.com.dius.pact.core.model.OptionalBody;
import au.com.dius.pact.core.model.V4Interaction;
import au.com.dius.pact.provider.BodyComparisonResult;
import au.com.dius.pact.provider.ResponseComparison;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** AC12-16: the pact verified by Maintenance notices an incompatible change and tolerates an added field. */
class PactSensitivityTest {
    private static boolean compatible(V4Interaction.AsynchronousMessage message, JsonNode event) {
        var result = ResponseComparison.Companion.compareMessage(message, OptionalBody.body(Events.bytes(event), message.getContents().getContents().getContentType()), Map.of());
        var body = result.getBodyMismatches().get();
        return body instanceof BodyComparisonResult b && b.getMismatches().isEmpty();
    }

    @Test
    void everyNeededFieldIsProtected() {
        int checked = 0;
        for (var interaction : DefaultPactReader.INSTANCE.loadPact(ContractSchema.ROOT.resolve("contracts/events/pacts/production-maintenance.json").toFile()).getInteractions()) {
            var message = (V4Interaction.AsynchronousMessage) interaction;
            var event = Events.MAPPER.readTree(message.getContents().getContents().getValue());
            assertThat(compatible(message, event)).as(message.getDescription()).isTrue();
            var extended = event.deepCopy();
            ((ObjectNode) extended).put("added", 1); ((ObjectNode) extended.get("payload")).put("added", "x");
            assertThat(compatible(message, extended)).as("campi aggiunti").isTrue();
            for (String level : new String[] {"", "/payload"}) {
                for (String field : event.at(level).propertyNames()) {
                    var removed = event.deepCopy(); ((ObjectNode) removed.at(level)).remove(field);
                    assertThat(compatible(message, removed)).as("senza " + level + "/" + field).isFalse();
                    var renamed = removed.deepCopy(); ((ObjectNode) renamed.at(level)).set(field + "2", event.at(level).get(field));
                    assertThat(compatible(message, renamed)).as("rinominato " + level + "/" + field).isFalse();
                    checked++;
                }
            }
            var next = event.deepCopy(); ((ObjectNode) next).put("eventVersion", 2);
            assertThat(compatible(message, next)).as("eventVersion 2").isFalse();
        }
        assertThat(checked).isEqualTo(29);
    }
}
