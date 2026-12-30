package it.protoforge.production;

import au.com.dius.pact.provider.junit5.PactVerificationContext;
import au.com.dius.pact.provider.junit5.PactVerificationInvocationContextProvider;
import au.com.dius.pact.provider.junit5.PluginTestTarget;
import au.com.dius.pact.provider.junitsupport.Provider;
import au.com.dius.pact.provider.junitsupport.loader.PactFolder;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.TestTemplate;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.grpc.server.lifecycle.GrpcServerLifecycle;

/** AC16-14: the pact written by Quality, verified by calling a gRPC server through the network. */
@ExtendWith(PactPlugin.class)
@SpringBootTest(classes = TrialSpecifications.class, webEnvironment = SpringBootTest.WebEnvironment.NONE,
    // The plugin writes its own log, next to itself, with the level of this logger: otherwise it grows by a megabyte per run.
    properties = {"spring.grpc.server.address=127.0.0.1", "spring.grpc.server.port=0", "logging.level.io.pact.plugins=warn"})
@Provider("production")
@PactFolder(SpecificationProviderPactTest.PACTS)
class SpecificationProviderPactTest {
    static final String PACTS = "../../../contracts/work-order-specification/pacts";
    @Autowired GrpcServerLifecycle server;

    static PluginTestTarget target(GrpcServerLifecycle server) {
        return new PluginTestTarget(new HashMap<>(Map.of("host", "127.0.0.1", "port", server.getPort(), "transport", "grpc")));
    }

    @BeforeEach
    void prepare(PactVerificationContext context) { context.setTarget(target(server)); }

    @TestTemplate
    @ExtendWith(PactVerificationInvocationContextProvider.class)
    void givesWhatTheConsumerNeeds(PactVerificationContext context) { context.verifyInteraction(); }
}
