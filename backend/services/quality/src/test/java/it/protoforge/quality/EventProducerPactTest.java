package it.protoforge.quality;

import au.com.dius.pact.provider.PactVerifyProvider;
import au.com.dius.pact.provider.junit5.MessageTestTarget;
import au.com.dius.pact.provider.junit5.PactVerificationContext;
import au.com.dius.pact.provider.junit5.PactVerificationInvocationContextProvider;
import au.com.dius.pact.provider.junitsupport.Provider;
import au.com.dius.pact.provider.junitsupport.loader.PactFolder;
import it.protoforge.quality.application.Inspections;
import it.protoforge.quality.application.ProductionFacts;
import it.protoforge.quality.domain.Inspecting.Outcome;
import it.protoforge.quality.domain.Inspecting.Report;
import it.protoforge.quality.infrastructure.messaging.EventReader;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.TestTemplate;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** AC10-16: Quality publishes what Production declared to need. The messages are the bodies saved in its real outbox. */
@SpringBootTest
@WithMockUser(roles = "quality")
@Provider("quality")
@PactFolder("../../../contracts/events/pacts")
class EventProducerPactTest {
    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        QualityDatabase.register(registry); Tokens.register(registry);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired Inspections inspections;
    @Autowired ProductionFacts facts;
    @Autowired EventReader reader;

    @BeforeEach
    void isolate(PactVerificationContext context) {
        QualityDatabase.clear(jdbc);
        if (context != null) context.setTarget(new MessageTestTarget(List.of("it.protoforge.quality")));
    }

    @TestTemplate
    @ExtendWith(PactVerificationInvocationContextProvider.class)
    void publishesWhatTheConsumerNeeds(PactVerificationContext context) { context.verifyInteraction(); }

    @PactVerifyProvider("una verifica con esito respinto")
    String rejected() { return inspected(new Report(Outcome.REJECTED, "DRILLING_MISALIGNED", "nota interna")); }
    @PactVerifyProvider("una verifica con esito accettato")
    String accepted() { return inspected(new Report(Outcome.ACCEPTED, null, null)); }

    private String inspected(Report report) {
        facts.apply(reader.read(Events.bytes(Events.example("drillCompleted"))));
        inspections.inspect(Events.PF026, "PF-026-P020", 1, report);
        return lastEvent();
    }

    private String lastEvent() { return jdbc.queryForObject("SELECT body FROM outbox_events ORDER BY id DESC LIMIT 1", String.class); }
}
