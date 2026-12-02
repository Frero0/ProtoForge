package it.protoforge.production.domain;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record WorkOrder(UUID id, String code, int quantity, String status, Instant createdAt,
                        Specification specification, Quote quote) {
    public record Operation(int sequence, String code, String description) {}
    public record Specification(String id, int revision, String title, String materialCode,
                                String tolerances, List<Operation> operations) {
        public Specification { operations = List.copyOf(operations); }
    }
    public record Quote(String id, String status, int quantity) {}
}
