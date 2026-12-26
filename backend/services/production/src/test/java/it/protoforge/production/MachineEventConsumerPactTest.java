package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;

import au.com.dius.pact.consumer.dsl.PactBuilder;
import au.com.dius.pact.consumer.dsl.PactDslJsonBody;
import au.com.dius.pact.consumer.junit5.PactConsumerTest;
import au.com.dius.pact.consumer.junit5.PactTestFor;
import au.com.dius.pact.consumer.junit5.ProviderType;
import au.com.dius.pact.core.model.PactSpecVersion;
import au.com.dius.pact.core.model.V4Interaction;
import au.com.dius.pact.core.model.V4Pact;
import au.com.dius.pact.core.model.annotations.Pact;
import it.protoforge.production.infrastructure.messaging.EventReader;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** AC12-16: what Production needs from the events of Maintenance, read by its real reader. Writes the pact for the producer. */
@VersionedPact.File("production-maintenance.json")
@PactConsumerTest
@PactTestFor(providerName = "maintenance", providerType = ProviderType.ASYNCH, pactVersion = PactSpecVersion.V4)
class MachineEventConsumerPactTest {
    private static final String CODE = "[A-Z0-9][A-Z0-9-]{0,31}";
    private static final String UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
    private static final String INSTANT = "\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(:\\d{2}(\\.\\d{1,9})?)?Z";
    private final EventReader reader = new EventReader(Events.MAPPER);

    /** Fixed values for what identifies type, version and source; forms for the rest, with the examples of the dataset. */
    private static PactDslJsonBody envelope(JsonNode example, String aggregateForm) {
        var body = new PactDslJsonBody();
        for (String fixed : new String[] {"eventType", "producer", "aggregateType"}) body.stringValue(fixed, example.get(fixed).asString());
        body.numberValue("eventVersion", 1);
        for (String id : new String[] {"eventId", "correlationId"}) body.stringMatcher(id, UUID, example.get(id).asString());
        body.stringMatcher("occurredAt", INSTANT, example.get("occurredAt").asString());
        body.stringMatcher("aggregateId", aggregateForm, example.get("aggregateId").asString());
        return body.integerType("aggregateVersion", example.get("aggregateVersion").asLong());
    }
    private static void text(PactDslJsonBody body, JsonNode example, String field, String form) { body.stringMatcher(field, form, example.get(field).asString()); }
    private static V4Pact message(PactBuilder pact, String description, PactDslJsonBody body) {
        return pact.usingLegacyMessageDsl().expectsToReceive(description).withContent(body).toPact(V4Pact.class);
    }

    @Pact(consumer = "production", provider = "maintenance")
    V4Pact stopped(PactBuilder pact) { return message(pact, "un fermo registrato", machine("sawStopped", "stoppedAt")); }
    @Pact(consumer = "production", provider = "maintenance")
    V4Pact restored(PactBuilder pact) { return message(pact, "un ripristino registrato", machine("sawRestored", "restoredAt")); }

    private static PactDslJsonBody machine(String name, String instant) {
        var example = Events.machine(name); var p = example.get("payload");
        var body = envelope(example, CODE);
        var payload = body.object("payload");
        text(payload, p, "machineId", CODE);
        text(payload, p, "stoppageId", UUID);
        payload.integerType("stoppageNumber", p.get("stoppageNumber").asLong());
        if (p.has("reason")) text(payload, p, "reason", "[A-Z][A-Z0-9_]{0,31}");
        text(payload, p, instant, INSTANT);
        payload.closeObject();
        return body;
    }

    @Test @PactTestFor(pactMethod = "stopped")
    void readsAStoppage(V4Interaction.AsynchronousMessage message) { reads(message, "sawStopped"); }
    @Test @PactTestFor(pactMethod = "restored")
    void readsARestoration(V4Interaction.AsynchronousMessage message) { reads(message, "sawRestored"); }
    private void reads(V4Interaction.AsynchronousMessage message, String example) {
        assertThat(reader.readMachine(message.getContents().getContents().getValue())).isEqualTo(reader.readMachine(Events.bytes(Events.machine(example))));
    }
}
