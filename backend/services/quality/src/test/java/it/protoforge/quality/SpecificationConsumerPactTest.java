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
import io.grpc.Grpc;
import io.grpc.InsecureChannelCredentials;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.AfterAllCallback;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.extension.ExtensionContext;

/** AC16-14: what Quality needs from the specification of Production. Writes the pact that Production verifies. */
@ExtendWith({PactPlugin.class, SpecificationConsumerPactTest.Versioned.class})
@PactConsumerTest
@PactTestFor(providerName = "production", providerType = ProviderType.SYNCH_MESSAGE, pactVersion = PactSpecVersion.V4)
@PactDirectory(SpecificationConsumerPactTest.GENERATED)
class SpecificationConsumerPactTest {
    /** Apart from target/pacts: the pact of the events between the same two services has the same file name. */
    static final String GENERATED = "target/grpc-pacts";
    private static final String FILE = "quality-production.json";
    private static final Path CONTRACT = ContractSchema.ROOT.resolve("contracts/work-order-specification");

    /** The generated pact must be the versioned one. Registered before the Pact extension, so it runs after the file is written. */
    static final class Versioned implements AfterAllCallback {
        @Override public void afterAll(ExtensionContext context) {
            assertThat(Events.MAPPER.readTree(Path.of(GENERATED, FILE).toFile()))
                .as("copiare backend/services/quality/" + GENERATED + "/" + FILE + " in contracts/work-order-specification/pacts")
                .isEqualTo(Events.MAPPER.readTree(CONTRACT.resolve("pacts").resolve(FILE).toFile()));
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
        var channel = Grpc.newChannelBuilderForAddress("127.0.0.1", production.getPort(), InsecureChannelCredentials.create()).build();
        try {
            var response = WorkOrderSpecificationsGrpc.newBlockingStub(channel).withDeadlineAfter(10, TimeUnit.SECONDS)
                .getWorkOrderSpecification(GetWorkOrderSpecificationRequest.newBuilder().setWorkOrderId(Events.PF026.toString()).build());
            assertThat(response.getWorkOrderId()).isEqualTo(Events.PF026.toString());
            assertThat(response.getSpecificationId()).isEqualTo("SPEC-DEMO-026");
            assertThat(response.getSpecificationRevision()).isEqualTo(1);
            assertThat(response.getTitle()).isEqualTo("Supporto dimostrativo");
            assertThat(response.getMaterialCode()).isEqualTo("MAT-DEMO-AL");
            assertThat(response.getTolerances()).isEqualTo("±0,1 mm");
        } finally {
            channel.shutdownNow().awaitTermination(5, TimeUnit.SECONDS);
        }
    }
}
