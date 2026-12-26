package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import it.protoforge.production.application.IncomingEvents.Unprocessable;
import it.protoforge.production.application.IncomingEvents.Unprocessable.Cause;
import it.protoforge.production.infrastructure.messaging.EventReader;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.node.ObjectNode;

/** Reading order of the contract: JSON, type and version, then the fields of the supported version. */
class EventReaderTest {
    private final EventReader reader = new EventReader(Events.MAPPER);

    private Cause refused(byte[] body) {
        var e = catchThrowableOfType(Unprocessable.class, () -> reader.read(body));
        return e == null ? null : e.reason();
    }

    @Test
    void readsTheExamplesAndRefusesTheCounterexamples() {
        for (String name : new String[] {"p001Accepted", "p020Rejected", "p020Accepted"}) {
            var example = Events.example(name);
            var event = reader.read(Events.bytes(example));
            assertThat(event.aggregateId()).isEqualTo(example.get("aggregateId").asString());
            assertThat(event.fact().inspection().outcome().name()).isEqualTo(example.at("/payload/outcome").asString());
            assertThat(event.fact().inspection().defectCode()).isEqualTo(example.at("/payload/defectCode").asString(null));
        }
        int checked = 0;
        for (var c : Events.DATA.get("validationCounterexamples")) {
            if (!c.get("schema").asString().equals("InspectionRecordedEvent")) continue;
            // The only one a consumer accepts: whoever receives ignores the fields it does not know.
            var expected = c.get("id").asString().equals("unknown-payload-field") ? null : Cause.MALFORMED;
            assertThat(refused(Events.bytes(c.get("value")))).as(c.get("id").asString()).isEqualTo(expected);
            checked++;
        }
        assertThat(checked).isEqualTo(8);
        // A defect code published later by Quality needs no new version.
        var newCode = Events.example("p020Rejected");
        ((ObjectNode) newCode.get("payload")).put("defectCode", "NEW_CODE_7");
        assertThat(refused(Events.bytes(newCode))).isNull();
    }

    @Test
    void readsTheEventsOfMaintenanceOnlyFromTheirQueue() {
        for (var example : Events.MACHINES.get("examples").properties()) {
            var event = reader.readMachine(Events.bytes(example.getValue()));
            var payload = example.getValue().get("payload");
            assertThat(event.eventType()).isEqualTo(example.getValue().get("eventType").asString());
            assertThat(event.fact().version()).isEqualTo(event.aggregateVersion()).isEqualTo(example.getValue().get("aggregateVersion").asLong());
            assertThat(event.fact().stoppageId().toString()).isEqualTo(payload.get("stoppageId").asString());
            assertThat(event.fact().at()).isEqualTo(event.occurredAt());
            assertThat(refused(Events.bytes(example.getValue()))).as("coda di Qualità").isEqualTo(Cause.MALFORMED);
        }
        assertThat(refusedMachine(Events.example("p001Accepted"))).as("coda di Manutenzione").isEqualTo(Cause.MALFORMED);
        int checked = 0;
        for (var c : Events.MACHINES.get("validationCounterexamples")) {
            // Whoever receives ignores the fields it does not know.
            var expected = switch (c.get("id").asString()) {
                case "event-version-unknown" -> Cause.UNSUPPORTED_VERSION;
                case "description-published", "work-published", "reason-on-restoration" -> null;
                default -> Cause.MALFORMED;
            };
            assertThat(refusedMachine(c.get("value"))).as(c.get("id").asString()).isEqualTo(expected);
            checked++;
        }
        assertThat(checked).isEqualTo(15);
        // A reason published later by Maintenance needs no new version.
        assertThat(refusedMachine(Events.stopped("MC-SAW-01", 1, "NEW_REASON_7"))).isNull();
    }
    private Cause refusedMachine(tools.jackson.databind.JsonNode event) {
        var e = catchThrowableOfType(Unprocessable.class, () -> reader.readMachine(Events.bytes(event)));
        return e == null ? null : e.reason();
    }

    @Test
    void theVersionIsReadBeforeTheOtherFields() {
        var future = Events.example("p001Accepted").put("eventVersion", 2);
        future.remove("payload"); future.put("eventId", "nuovo-formato");
        assertThat(refused(Events.bytes(future))).isEqualTo(Cause.UNSUPPORTED_VERSION);
        var missing = Events.example("p001Accepted"); missing.remove("eventVersion");
        assertThat(refused(Events.bytes(missing))).isEqualTo(Cause.MALFORMED);
        var foreign = Events.example("millCompleted").put("eventVersion", 2);
        assertThat(refused(Events.bytes(foreign))).isEqualTo(Cause.MALFORMED);
        for (String body : new String[] {"", "{\"eventId\":", "[]", "null", "{}", "{} {}"}) {
            assertThat(refused(body.getBytes(StandardCharsets.UTF_8))).as(body).isEqualTo(Cause.MALFORMED);
        }
    }
}
