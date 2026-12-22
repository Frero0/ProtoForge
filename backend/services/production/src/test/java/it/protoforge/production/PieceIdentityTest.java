package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;

import it.protoforge.production.domain.PieceIdentity;
import org.junit.jupiter.api.Test;

/** ADR-0007 §8 on the examples shared with Quality. */
class PieceIdentityTest {
    @Test
    void sharedExamplesAndCounterexamples() {
        var examples = Events.read("contracts/work-planning/work-planning-demo-data.json").get("pieceIdentityExamples");
        assertThat(examples.size()).isEqualTo(5);
        for (var x : examples) {
            String code = x.get("workOrderCode").asString(); int quantity = x.get("quantity").asInt();
            assertThat(PieceIdentity.id(code, quantity, 1)).isEqualTo(x.get("first").asString());
            assertThat(PieceIdentity.id(code, quantity, quantity)).isEqualTo(x.get("last").asString());
            assertThat(PieceIdentity.number(code, quantity, x.get("first").asString())).hasValue(1);
            assertThat(PieceIdentity.number(code, quantity, x.get("last").asString())).hasValue(quantity);
        }
        var wrong = Events.DATA.get("pieceIdentityCounterexamples");
        assertThat(wrong.size()).isEqualTo(5);
        for (var x : wrong) {
            assertThat(PieceIdentity.number(x.get("workOrderCode").asString(), x.get("quantity").asInt(), x.get("pieceId").asString()))
                    .as(x.get("reason").asString()).isEmpty();
        }
    }
}
