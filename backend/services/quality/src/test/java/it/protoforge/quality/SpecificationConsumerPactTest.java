package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;

import au.com.dius.pact.consumer.MockServer;
import au.com.dius.pact.consumer.dsl.PactBuilder;
import au.com.dius.pact.consumer.junit.MockServerConfig;
import au.com.dius.pact.consumer.junit5.PactConsumerTest;
import au.com.dius.pact.consumer.junit5.PactTestFor;
import au.com.dius.pact.consumer.junit5.ProviderType;
import au.com.dius.pact.consumer.model.MockServerImplementation;
import au.com.dius.pact.core.model.PactSpecVersion;
import au.com.dius.pact.core.model.V4Pact;
import au.com.dius.pact.core.model.annotations.Pact;
import au.com.dius.pact.core.model.annotations.PactDirectory;
import it.protoforge.quality.application.SpecificationGateway.OrderSpecification;
import it.protoforge.quality.infrastructure.production.GrpcSpecificationGateway;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.AfterAllCallback;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.extension.ExtensionContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/**
 * AC16-13 and 14: what Quality needs from the specification of Production, read with its real client, and the token that
 * it sends. Writes the pact that Production verifies: in place of a token it holds a placeholder.
 */
@ExtendWith({PactPlugin.class, SpecificationConsumerPactTest.Versioned.class})
@PactConsumerTest
@PactTestFor(providerName = "production", providerType = ProviderType.SYNCH_MESSAGE, pactVersion = PactSpecVersion.V4)
@PactDirectory(SpecificationConsumerPactTest.GENERATED)
class SpecificationConsumerPactTest {
    /** Apart from target/pacts: the pact of the events between the same two services has the same file name. */
    static final String GENERATED = "target/grpc-pacts";
    private static final String FILE = "quality-production.json";
    static final Path CONTRACT = ContractSchema.ROOT.resolve("contracts/work-order-specification");

    /** What the pact shows in place of a token: it has not even the form of one. */
    private static final String PLACEHOLDER = "TOKEN-DELLA-PERSONA";
    /** What the client sends in the test: different from the placeholder, to be looked for in the files. */
    private static final String TOKEN = "header.payload.only-for-the-contract-test";

    /** The generated pact must be the versioned one. Registered before the Pact extension, so it runs after the file is written. */
    static final class Versioned implements AfterAllCallback {
        @Override public void afterAll(ExtensionContext context) throws IOException {
            noTokenInTheFiles(TOKEN);
            assertThat(Events.MAPPER.readTree(Path.of(GENERATED, FILE).toFile()))
                .as("copiare backend/services/quality/" + GENERATED + "/" + FILE + " in contracts/work-order-specification/pacts")
                .isEqualTo(Events.MAPPER.readTree(CONTRACT.resolve("pacts").resolve(FILE).toFile()));
        }
    }

    /** The generated pact, what the library collects from the plugin and the log of the plugin. A part of the token is enough. */
    static void noTokenInTheFiles(String token) throws IOException {
        for (var folder : new Path[] {CONTRACT.resolve("pacts"), Path.of(GENERATED), Path.of(System.getenv("PACT_OUTPUT_DIR")), Path.of(System.getenv("PACT_PLUGIN_DIR"), "protobuf-" + PactPlugin.VERSION, "log")}) {
            if (!Files.isDirectory(folder)) continue;
            try (var files = Files.walk(folder)) {
                for (var file : files.filter(Files::isRegularFile).toList()) {
                    assertThat(Files.readString(file, StandardCharsets.ISO_8859_1).contains(token.substring(token.lastIndexOf('.')))).as("token in " + file).isFalse();
                }
            }
        }
    }

    @Pact(consumer = "quality", provider = "production")
    V4Pact specification(PactBuilder pact) {
        return pact.usingPlugin("protobuf", PactPlugin.VERSION)
            .expectsToReceive("la specifica di una commessa", "core/interaction/synchronous-message")
            .with(Map.of(
                "pact:proto", CONTRACT.resolve("work-order-specification-v1.proto").toAbsolutePath().normalize().toString(),
                "pact:content-type", "application/grpc",
                "pact:proto-service", "WorkOrderSpecifications/GetWorkOrderSpecification",
                "requestMetadata", Map.of("authorization", "matching(regex, 'Bearer .+', 'Bearer " + PLACEHOLDER + "')"),
                "request", Map.of("work_order_id", "matching(regex, '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '" + Events.PF026 + "')"),
                "response", List.of(Map.of(
                    "work_order_id", "matching(regex, '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '" + Events.PF026 + "')",
                    "specification_id", "notEmpty('SPEC-DEMO-026')",
                    // Not just "integer": an absent number arrives as zero, which is an integer too.
                    "specification_revision", "matching(regex, '[1-9][0-9]*', '1')",
                    "title", "notEmpty('Supporto dimostrativo')",
                    "material_code", "notEmpty('MAT-DEMO-AL')",
                    "tolerances", "notEmpty('±0,1 mm')"))))
            .toPact();
    }

    @Test
    @PactTestFor(pactMethod = "specification")
    @MockServerConfig(implementation = MockServerImplementation.Plugin, registryEntry = "protobuf/transport/grpc")
    void readsEveryFieldItNeeds(MockServer production) throws Exception {
        var token = Jwt.withTokenValue(TOKEN).header("alg", "none").subject("test-user").issuedAt(Instant.now()).build();
        SecurityContextHolder.setContext(new SecurityContextImpl(new JwtAuthenticationToken(token)));
        try (var context = SpecificationGatewayTest.client("127.0.0.1", production.getPort())) {
            assertThat(context.getBean(GrpcSpecificationGateway.class).read(Events.PF026))
                .isEqualTo(new OrderSpecification(Events.PF026, "SPEC-DEMO-026", 1, "Supporto dimostrativo", "MAT-DEMO-AL", "±0,1 mm"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
}
