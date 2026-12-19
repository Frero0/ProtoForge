package it.protoforge.quality;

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
import it.protoforge.quality.application.IncomingEvents.OperationCompleted;
import it.protoforge.quality.application.IncomingEvents.ReworkCompleted;
import it.protoforge.quality.infrastructure.messaging.EventReader;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** AC10-16: what Quality needs from the events of Production, read by its real reader. Writes the pact for the producer. */
@VersionedPact.File("quality-production.json")
@PactConsumerTest
@PactTestFor(providerName = "production", providerType = ProviderType.ASYNCH, pactVersion = PactSpecVersion.V4)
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

    @Pact(consumer = "quality", provider = "production")
    V4Pact operationCompleted(PactBuilder pact) {
        var example = Events.example("millCompleted"); var p = example.get("payload");
        var body = envelope(example, UUID + ":[1-9][0-9]{0,9}");
        var payload = body.object("payload");
        for (String id : new String[] {"workOrderId", "completionId"}) text(payload, p, id, UUID);
        for (String code : new String[] {"workOrderCode", "machineId", "operatorId"}) text(payload, p, code, CODE);
        for (String number : new String[] {"quantity", "sequence", "operationVersion"}) payload.integerType(number, p.get(number).asLong());
        text(payload, p, "operationCode", ".{1,64}");
        text(payload, p, "completedAt", INSTANT);
        payload.booleanType("lastOperation", p.get("lastOperation").asBoolean());
        payload.closeObject();
        return message(pact, "una lavorazione completata", body);
    }

    @Pact(consumer = "quality", provider = "production")
    V4Pact reworkCompleted(PactBuilder pact) {
        var example = Events.example("p020ReworkCompleted"); var p = example.get("payload");
        var body = envelope(example, PIECE);
        var payload = body.object("payload");
        for (String id : new String[] {"workOrderId", "reworkId"}) text(payload, p, id, UUID);
        text(payload, p, "workOrderCode", CODE);
        text(payload, p, "pieceId", PIECE);
        payload.integerType("inspectionNumber", p.get("inspectionNumber").asLong());
        text(payload, p, "completedAt", INSTANT);
        payload.closeObject();
        return message(pact, "una rilavorazione completata", body);
    }

    @Test @PactTestFor(pactMethod = "operationCompleted")
    void readsACompletedOperation(V4Interaction.AsynchronousMessage message) {
        var expected = reader.read(Events.bytes(Events.example("millCompleted")));
        assertThat(reader.read(message.getContents().getContents().getValue())).isEqualTo(expected);
        assertThat(expected.fact()).isInstanceOf(OperationCompleted.class);
    }

    @Test @PactTestFor(pactMethod = "reworkCompleted")
    void readsACompletedRework(V4Interaction.AsynchronousMessage message) {
        var expected = reader.read(Events.bytes(Events.example("p020ReworkCompleted")));
        assertThat(reader.read(message.getContents().getContents().getValue())).isEqualTo(expected);
        assertThat(expected.fact()).isInstanceOf(ReworkCompleted.class);
    }
}
