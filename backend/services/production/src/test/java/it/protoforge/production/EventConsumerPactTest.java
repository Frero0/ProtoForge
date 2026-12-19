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

/** AC10-16: what Production needs from the events of Quality, read by its real reader. Writes the pact for the producer. */
@VersionedPact.File("production-quality.json")
@PactConsumerTest
@PactTestFor(providerName = "quality", providerType = ProviderType.ASYNCH, pactVersion = PactSpecVersion.V4)
class EventConsumerPactTest {
    private static final String CODE = "[A-Z0-9][A-Z0-9-]{0,31}", PIECE = CODE + "-P[0-9]{3,10}";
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

    @Pact(consumer = "production", provider = "quality")
    V4Pact rejected(PactBuilder pact) { return message(pact, "una verifica con esito respinto", inspection("p020Rejected")); }
    @Pact(consumer = "production", provider = "quality")
    V4Pact accepted(PactBuilder pact) { return message(pact, "una verifica con esito accettato", inspection("p020Accepted")); }

    private static PactDslJsonBody inspection(String name) {
        var example = Events.example(name); var p = example.get("payload");
        var body = envelope(example, PIECE);
        var payload = body.object("payload");
        for (String id : new String[] {"workOrderId", "inspectionId"}) text(payload, p, id, UUID);
        text(payload, p, "workOrderCode", CODE);
        text(payload, p, "pieceId", PIECE);
        payload.integerType("inspectionNumber", p.get("inspectionNumber").asLong());
        payload.stringValue("outcome", p.get("outcome").asString());
        if (p.has("defectCode")) text(payload, p, "defectCode", "[A-Z][A-Z0-9_]{0,31}");
        text(payload, p, "inspectedAt", INSTANT);
        payload.closeObject();
        return body;
    }

    @Test @PactTestFor(pactMethod = "rejected")
    void readsARejection(V4Interaction.AsynchronousMessage message) { reads(message, "p020Rejected"); }
    @Test @PactTestFor(pactMethod = "accepted")
    void readsAnAcceptance(V4Interaction.AsynchronousMessage message) { reads(message, "p020Accepted"); }
    private void reads(V4Interaction.AsynchronousMessage message, String example) {
        assertThat(reader.read(message.getContents().getContents().getValue())).isEqualTo(reader.read(Events.bytes(Events.example(example))));
    }
}
