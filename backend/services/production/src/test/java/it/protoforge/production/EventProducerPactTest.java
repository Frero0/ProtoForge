package it.protoforge.production;

import au.com.dius.pact.provider.PactVerifyProvider;
import au.com.dius.pact.provider.junit5.MessageTestTarget;
import au.com.dius.pact.provider.junit5.PactVerificationContext;
import au.com.dius.pact.provider.junit5.PactVerificationInvocationContextProvider;
import au.com.dius.pact.provider.junitsupport.Provider;
import au.com.dius.pact.provider.junitsupport.loader.PactFolder;
import it.protoforge.production.application.CreateOrder;
import it.protoforge.production.application.QualityFacts;
import it.protoforge.production.application.Reworks;
import it.protoforge.production.application.WorkOrders;
import it.protoforge.production.application.WorkPlanning;
import it.protoforge.production.infrastructure.messaging.EventReader;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.TestTemplate;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** AC10-16: Production publishes what Quality declared to need. The messages are the bodies saved in its real outbox. */
@SpringBootTest
@WithMockUser(roles = "production")
@Provider("production")
@PactFolder("../../../contracts/events/pacts")
class EventProducerPactTest {
    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> PlanningDatabase.url("production"));
        registry.add("spring.datasource.username", () -> "production_app");
        registry.add("spring.datasource.password", () -> "production-test-only");
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired WorkOrders orders;
    @Autowired WorkPlanning planning;
    @Autowired Reworks reworks;
    @Autowired QualityFacts facts;
    @Autowired EventReader reader;

    @BeforeEach
    void isolate(PactVerificationContext context) {
        jdbc.execute("DELETE FROM work_plan_completions; DELETE FROM work_plan_assignments; DELETE FROM work_plan_operations");
        Events.isolate(jdbc);
        if (context != null) context.setTarget(new MessageTestTarget(List.of("it.protoforge.production")));
    }

    @TestTemplate
    @ExtendWith(PactVerificationInvocationContextProvider.class)
    void publishesWhatTheConsumerNeeds(PactVerificationContext context) { context.verifyInteraction(); }

    @PactVerifyProvider("una lavorazione completata")
    String operationCompleted() {
        var order = orders.create(new CreateOrder("T10-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(), 5, "SPEC-DEMO-005", 2, "QUOTE-DEMO-005"));
        jdbc.update("INSERT INTO material_demands VALUES (?,'{}')", order.id());
        jdbc.update("INSERT INTO material_attempts VALUES (?,?,?,'RESERVED','{\"status\":\"RESERVED\"}')", UUID.randomUUID(), UUID.randomUUID(), order.id());
        planning.assign(order.id(), 1, "MC-CNC-01", "OP-04");
        planning.complete(order.id(), 1);
        return lastEvent();
    }

    @PactVerifyProvider("una rilavorazione completata")
    String reworkCompleted() {
        facts.apply(reader.read(Events.bytes(Events.example("p020Rejected"))));
        reworks.request(Events.PF026, "PF-026-P020", 1);
        reworks.complete(Events.PF026, "PF-026-P020", 1);
        return lastEvent();
    }

    private String lastEvent() { return jdbc.queryForObject("SELECT body FROM outbox_events ORDER BY id DESC LIMIT 1", String.class); }
}
