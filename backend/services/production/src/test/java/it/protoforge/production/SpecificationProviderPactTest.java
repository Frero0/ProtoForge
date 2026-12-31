package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;

import au.com.dius.pact.provider.RequestData;
import au.com.dius.pact.provider.junit5.PactVerificationContext;
import au.com.dius.pact.provider.junit5.PactVerificationInvocationContextProvider;
import au.com.dius.pact.provider.junit5.PluginTestTarget;
import au.com.dius.pact.provider.junitsupport.Provider;
import au.com.dius.pact.provider.junitsupport.loader.PactFolder;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.TestTemplate;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.grpc.server.lifecycle.GrpcServerLifecycle;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * AC16-14: the pact written by Quality, verified by calling the real gRPC server of Production, with its checks and its
 * database. The pact does not say that a token is needed: it is added here, to the call and to nothing that is saved.
 */
@ExtendWith(PactPlugin.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    // The plugin writes its own log, next to itself, with the level of this logger: otherwise it grows by a megabyte per run.
    properties = "logging.level.io.pact.plugins=warn")
@Provider("production")
@PactFolder(SpecificationProviderPactTest.PACTS)
class SpecificationProviderPactTest {
    static final String PACTS = "../../../contracts/work-order-specification/pacts";
    private static String token;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> PlanningDatabase.url("production"));
        registry.add("spring.datasource.username", () -> "production_app");
        registry.add("spring.datasource.password", () -> "production-test-only");
        Tokens.register(registry);
    }

    @Autowired GrpcServerLifecycle server;
    @Autowired JdbcTemplate jdbc;

    static PluginTestTarget target(GrpcServerLifecycle server) {
        return new PluginTestTarget(new HashMap<>(Map.of("host", "127.0.0.1", "port", server.getPort(), "transport", "grpc")));
    }

    @BeforeAll
    static void sign() { token = Tokens.withRole("quality"); }

    /** The order of the pact is saved by the test. */
    @BeforeEach
    void prepare(PactVerificationContext context) {
        Events.isolate(jdbc);
        context.setTarget(target(server));
    }

    @TestTemplate
    @ExtendWith(PactVerificationInvocationContextProvider.class)
    void givesWhatTheConsumerNeeds(PactVerificationContext context, RequestData request) {
        request.getMetadata().put("authorization", "Bearer " + token);
        context.verifyInteraction();
    }

    @AfterAll
    static void theTokenIsNotInAnyFile() throws IOException {
        for (var folder : new Path[] {Path.of(PACTS), Path.of(System.getenv("PACT_OUTPUT_DIR")), Path.of(System.getenv("PACT_PLUGIN_DIR"), "protobuf-" + PactPlugin.VERSION, "log")}) {
            if (!Files.isDirectory(folder)) continue;
            try (var files = Files.walk(folder)) {
                for (var file : files.filter(Files::isRegularFile).toList()) {
                    assertThat(Files.readString(file, StandardCharsets.ISO_8859_1).contains(token.substring(token.lastIndexOf('.')))).as("token in " + file).isFalse();
                }
            }
        }
    }
}
