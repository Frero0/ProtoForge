package it.protoforge.maintenance;

import au.com.dius.pact.provider.PactVerifyProvider;
import au.com.dius.pact.provider.junit5.MessageTestTarget;
import au.com.dius.pact.provider.junit5.PactVerificationContext;
import au.com.dius.pact.provider.junit5.PactVerificationInvocationContextProvider;
import au.com.dius.pact.provider.junitsupport.Provider;
import au.com.dius.pact.provider.junitsupport.loader.PactFolder;
import it.protoforge.maintenance.application.Stoppages;
import it.protoforge.maintenance.domain.Stopping.Report;
import it.protoforge.maintenance.domain.Stopping.StoppageReason;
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

/** AC12-16: Maintenance publishes what Production declared to need. The messages are the bodies saved in its real outbox. */
@SpringBootTest
@WithMockUser(roles = "maintenance")
@Provider("maintenance")
@PactFolder("../../../contracts/events/pacts")
class EventProducerPactTest {
    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) { MaintenanceDatabase.register(registry); }

    @Autowired JdbcTemplate jdbc;
    @Autowired Stoppages stoppages;

    @BeforeEach
    void isolate(PactVerificationContext context) {
        MaintenanceDatabase.clear(jdbc);
        if (context != null) context.setTarget(new MessageTestTarget(List.of("it.protoforge.maintenance")));
    }

    @TestTemplate
    @ExtendWith(PactVerificationInvocationContextProvider.class)
    void publishesWhatTheConsumerNeeds(PactVerificationContext context) { context.verifyInteraction(); }

    @PactVerifyProvider("un fermo registrato")
    String stopped() {
        stoppages.stop("MC-SAW-01", 1, new Report(StoppageReason.BREAKDOWN, "Lama rotta"));
        return lastEvent();
    }

    @PactVerifyProvider("un ripristino registrato")
    String restored() {
        stopped();
        stoppages.restore("MC-SAW-01", 1, "Lama sostituita");
        return lastEvent();
    }

    private String lastEvent() { return jdbc.queryForObject("SELECT body FROM outbox_events ORDER BY id DESC LIMIT 1", String.class); }
}
