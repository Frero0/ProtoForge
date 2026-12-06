package it.protoforge.inventory.domain;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import com.fasterxml.jackson.annotation.JsonInclude;
public final class Reservation {
    private Reservation() {}
    public record Line(String materialCode, String quantity, String unit) {
        public BigDecimal amount() { return new BigDecimal(quantity); }
    }
    public record Request(UUID workOrderId, String specificationId, int specificationRevision,
                          int recipeRevision, List<Line> lines) {
        public Request { lines = lines.stream().sorted(Comparator.comparing(Line::materialCode)).toList(); }
    }
    public record Shortage(String materialCode, String unit, String requested, String available) {}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Decision(UUID requestId, UUID workOrderId, String status, long version, List<Line> lines,
                           Instant createdAt, Instant updatedAt, UUID reservationId, String reasonCode,
                           List<Shortage> shortages, UUID blockingRequestId) {
        public Decision released(Instant now) {
            return new Decision(requestId, workOrderId, "RELEASED", 2, lines, createdAt, now,
                                reservationId, null, null, null);
        }
    }
    public record Result(Decision decision, boolean created) {}
    public record Stock(String materialCode, String unit, String onHand, String reserved, String available) {}
}
