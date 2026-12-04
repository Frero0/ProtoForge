package it.protoforge.production.infrastructure.demo;

import it.protoforge.production.application.*;
import it.protoforge.production.domain.WorkOrder;
import java.io.IOException;
import java.util.ArrayList;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Component
public class LocalPrerequisites implements Prerequisites {
    private final JsonNode dataset;
    public LocalPrerequisites(JsonMapper mapper) throws IOException {
        try (var input = new ClassPathResource("demo/work-orders-demo-data.json").getInputStream()) {
            dataset = mapper.readTree(input);
        }
    }
    @Override
    public Snapshots resolve(CreateOrder c) {
        JsonNode specification = null, quote = null;
        for (var s : dataset.get("specifications")) {
            if (s.get("id").asString().equals(c.specificationId())
                    && s.get("revision").asInt() == c.specificationRevision()) specification = s;
        }
        for (var q : dataset.get("quotes")) {
            if (q.get("id").asString().equals(c.quoteId())) quote = q;
        }
        if (specification == null || quote == null || !specification.get("approved").asBoolean()
                || !quote.get("status").asString().equals("ACCEPTED")
                || !quote.get("specificationId").asString().equals(c.specificationId())
                || quote.get("specificationRevision").asInt() != c.specificationRevision()
                || quote.get("quantity").asInt() != c.quantity()) {
            throw new OrderFailure(OrderFailure.Reason.REFERENCE);
        }
        var operations = new ArrayList<WorkOrder.Operation>();
        for (var op : specification.get("operations")) {
            operations.add(new WorkOrder.Operation(op.get("sequence").asInt(), op.get("code").asString(),
                    op.get("description").asString()));
        }
        return new Snapshots(new WorkOrder.Specification(c.specificationId(), c.specificationRevision(),
                specification.get("title").asString(), specification.get("materialCode").asString(),
                specification.get("tolerances").asString(), operations),
                new WorkOrder.Quote(c.quoteId(), "ACCEPTED", c.quantity()));
    }
}
