package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import it.protoforge.quality.application.IncomingEvents.*;
import it.protoforge.quality.application.IncomingEvents.Unprocessable.Cause;
import it.protoforge.quality.infrastructure.messaging.EventReader;
import java.nio.charset.StandardCharsets;
import java.util.Set;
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
    void readsTheExamplesOfTheContract() {
        for (String name : Set.of("cutCompleted", "drillCompleted", "millCompleted")) {
            var example = Events.example(name);
            var event = reader.read(Events.bytes(example));
            assertThat(event.eventId().toString()).isEqualTo(example.get("eventId").asString());
            assertThat(((OperationCompleted) event.fact()).lastOperation()).isEqualTo(example.at("/payload/lastOperation").asBoolean());
        }
        assertThat(((ReworkCompleted) reader.read(Events.bytes(Events.example("p020ReworkCompleted"))).fact()).pieceId()).isEqualTo("PF-026-P020");
    }

    @Test
    void refusesTheCounterexamplesAndToleratesUnknownFields() {
        int checked = 0;
        for (var c : Events.DATA.get("validationCounterexamples")) {
            String id = c.get("id").asString();
            if (c.get("schema").asString().equals("InspectionRecordedEvent")) continue; // received by Production
            var expected = switch (id) {
                case "event-version-unknown" -> Cause.UNSUPPORTED_VERSION;
                case "unknown-envelope-field" -> null;
                default -> Cause.MALFORMED;
            };
            assertThat(refused(Events.bytes(c.get("value")))).as(id).isEqualTo(expected);
            checked++;
        }
        assertThat(checked).isGreaterThan(10);
        var extra = Events.example("millCompleted");
        ((ObjectNode) extra.get("payload")).put("shift", "A");
        assertThat(refused(Events.bytes(extra))).isNull();
    }

    @Test
    void theVersionIsReadBeforeTheOtherFields() {
        var future = Events.example("millCompleted").put("eventVersion", 2);
        future.remove("payload"); future.put("eventId", "nuovo-formato");
        assertThat(refused(Events.bytes(future))).isEqualTo(Cause.UNSUPPORTED_VERSION);
        for (String version : new String[] {"null", "\"1\"", "1.5", "true"}) {
            String body = Events.example("millCompleted").toString().replace("\"eventVersion\":1", "\"eventVersion\":" + version);
            assertThat(refused(body.getBytes(StandardCharsets.UTF_8))).as(version).isEqualTo(Cause.MALFORMED);
        }
        var unknownType = Events.example("millCompleted").put("eventType", "quality.inspection-recorded").put("eventVersion", 2);
        assertThat(refused(Events.bytes(unknownType))).isEqualTo(Cause.MALFORMED);
        for (String body : new String[] {"", "{\"eventId\":", "[]", "null", "\"x\"", "{}", "{} {}"}) {
            assertThat(refused(body.getBytes(StandardCharsets.UTF_8))).as(body).isEqualTo(Cause.MALFORMED);
        }
    }
}
