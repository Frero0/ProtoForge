package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;

import au.com.dius.pact.consumer.PluginMockServer;
import au.com.dius.pact.consumer.model.MockProviderConfig;
import au.com.dius.pact.consumer.model.MockServerImplementation;
import au.com.dius.pact.core.model.DefaultPactReader;
import au.com.dius.pact.core.model.PactSpecVersion;
import au.com.dius.pact.core.model.V4Pact;
import au.com.dius.pact.core.support.Result;
import io.grpc.Metadata;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.netty.NettyChannelBuilder;
import io.grpc.stub.MetadataUtils;
import io.pact.plugins.jvm.core.DefaultPluginManager;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import java.io.IOException;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

/** AC16-13 and 14: the versioned pact, played by Pact in the place of Production, refuses a call without its token. */
@ExtendWith(PactPlugin.class)
class SpecificationPactSensitivityTest {
    private static final String TOKEN = "header.payload.only-for-the-sensitivity-test";

    /** Pact loads the plugin while it writes a pact, not while it plays one: this class may run before the one that writes. */
    @BeforeAll
    static void loadThePlugin() {
        assertThat(DefaultPluginManager.INSTANCE.loadPlugin("protobuf", PactPlugin.VERSION)).isInstanceOf(Result.Ok.class);
    }

    @Test
    void aClientThatSendsNoTokenBreaksTheContract() throws Exception {
        assertThat(call("Bearer " + TOKEN)).as("con il token").isEqualTo(Status.Code.OK);
        assertThat(call(null)).as("senza token").isEqualTo(Status.Code.FAILED_PRECONDITION);
        // Not the token: the library prints in its own log a value that does not match.
        assertThat(call("Basic altro-valore")).as("con un altro schema").isEqualTo(Status.Code.FAILED_PRECONDITION);
        assertThat(call("Bearer ")).as("senza il valore").isEqualTo(Status.Code.FAILED_PRECONDITION);
    }

    @AfterAll
    static void theTokenIsNotInAnyFile() throws IOException { SpecificationConsumerPactTest.noTokenInTheFiles(TOKEN); }

    /** Every call has its own server: Pact keeps the outcome of the previous ones. */
    private static Status.Code call(String authorization) throws InterruptedException {
        var pact = (V4Pact) DefaultPactReader.INSTANCE.loadPact(SpecificationConsumerPactTest.CONTRACT.resolve("pacts/quality-production.json").toFile());
        var server = new PluginMockServer(pact, new MockProviderConfig("127.0.0.1", 0, PactSpecVersion.V4, "http", MockServerImplementation.Plugin, false, "protobuf/transport/grpc"));
        server.start();
        try {
            server.waitForServer();
            var channel = NettyChannelBuilder.forAddress("127.0.0.1", server.getPort()).usePlaintext().build();
            try {
                var headers = new Metadata();
                if (authorization != null) headers.put(Metadata.Key.of("authorization", Metadata.ASCII_STRING_MARSHALLER), authorization);
                WorkOrderSpecificationsGrpc.newBlockingStub(channel).withInterceptors(MetadataUtils.newAttachHeadersInterceptor(headers)).withDeadlineAfter(10, TimeUnit.SECONDS)
                    .getWorkOrderSpecification(GetWorkOrderSpecificationRequest.newBuilder().setWorkOrderId(Events.PF026.toString()).build());
                return Status.Code.OK;
            } catch (StatusRuntimeException e) {
                return e.getStatus().getCode();
            } finally {
                channel.shutdownNow().awaitTermination(5, TimeUnit.SECONDS);
            }
        } finally {
            server.stop();
        }
    }
}
