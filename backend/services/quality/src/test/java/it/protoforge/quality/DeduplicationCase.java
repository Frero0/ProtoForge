package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import it.protoforge.quality.application.IncomingEvents.Result;
import it.protoforge.quality.application.IncomingEvents.Unprocessable;
import it.protoforge.quality.application.Inspections;
import it.protoforge.quality.application.ProductionFacts;
import it.protoforge.quality.domain.Inspecting.*;
import it.protoforge.quality.infrastructure.messaging.EventReader;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** AC10-17: the same persistence and deduplication case, with the same migration, on H2 and on PostgreSQL. */
@WithMockUser(roles = "quality")
abstract class DeduplicationCase {
    @Autowired JdbcTemplate jdbc;
    @Autowired ProductionFacts facts;
    @Autowired EventReader reader;
    @Autowired Inspections inspections;

    @BeforeEach void isolate() { QualityDatabase.clear(jdbc); }

    private Result apply(JsonNode event) { return facts.apply(reader.read(Events.bytes(event))); }
    private int rows(String table) { return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class); }

    @Test
    void savesOnceAndRecognizesRepetitions() {
        var mill = Events.example("millCompleted");
        assertThat(apply(Events.example("cutCompleted"))).isEqualTo(Result.RECORDED);
        assertThat(apply(mill)).isEqualTo(Result.APPLIED);
        assertThat(apply(mill)).isEqualTo(Result.DUPLICATE);
        assertThat(apply(Events.copy(mill))).isEqualTo(Result.ALREADY_APPLIED);
        var different = Events.copy(mill);
        ((ObjectNode) different.get("payload")).put("quantity", 6);
        assertThatThrownBy(() -> apply(different)).isInstanceOf(Unprocessable.class);
        assertThat(List.of(rows("lots"), rows("operation_completions"), rows("inbox_events"))).containsExactly(1, 2, 3);

        String piece = "PF-DEMO-005-P003";
        var defect = new Report(Outcome.REJECTED, "OTHER", "Bordo irregolare");
        assertThat(inspections.inspect(Events.PFD005, piece, 1, defect).recorded()).isTrue();
        assertThat(inspections.inspect(Events.PFD005, piece, 1, defect).recorded()).isFalse();
        assertThatThrownBy(() -> inspections.inspect(Events.PFD005, "PF-DEMO-005-P004", 2, defect)).isInstanceOf(Rejected.class);
        assertThat(rows("pieces")).as("un rifiuto non crea il pezzo").isEqualTo(1);
        var rework = Events.rework(Events.PFD005, "PF-DEMO-005", piece, 1);
        assertThat(apply(rework)).isEqualTo(Result.APPLIED);
        assertThat(apply(rework)).isEqualTo(Result.DUPLICATE);
        inspections.inspect(Events.PFD005, piece, 2, new Report(Outcome.ACCEPTED, null, null));

        var saved = inspections.piece(Events.PFD005, piece);
        assertThat(saved.status()).isEqualTo(PieceStatus.ACCEPTED);
        assertThat(saved.inspections()).extracting(Inspection::number).containsExactly(1, 2);
        assertThat(saved.inspections().getFirst().report()).isEqualTo(defect);
        assertThat(inspections.lot(Events.PFD005).counts()).isEqualTo(new Counts(4, 1, 0, 0));
        assertThat(inspections.openLots()).hasSize(1);
        assertThat(rows("outbox_events")).isEqualTo(2);
    }
}
