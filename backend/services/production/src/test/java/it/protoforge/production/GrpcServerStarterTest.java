package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;

import io.grpc.Grpc;
import io.grpc.InsecureChannelCredentials;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.grpc.server.lifecycle.GrpcServerLifecycle;

/** AC16-01: the server starter answers a real call through the network with the classes generated from the contract. */
@SpringBootTest(classes = TrialSpecifications.class, webEnvironment = SpringBootTest.WebEnvironment.NONE,
    properties = {"spring.grpc.server.address=127.0.0.1", "spring.grpc.server.port=0"})
class GrpcServerStarterTest {
    @Autowired GrpcServerLifecycle server;

    @Test
    void answersThroughTheNetwork() throws Exception {
        var channel = Grpc.newChannelBuilderForAddress("127.0.0.1", server.getPort(), InsecureChannelCredentials.create()).build();
        try {
            var response = WorkOrderSpecificationsGrpc.newBlockingStub(channel).withDeadlineAfter(10, TimeUnit.SECONDS)
                .getWorkOrderSpecification(GetWorkOrderSpecificationRequest.newBuilder().setWorkOrderId(Events.PF026.toString()).build());
            assertThat(response).isEqualTo(TrialSpecifications.EXAMPLE);
            assertThat(response.getTolerances()).contains("±0,1 mm");
        } finally {
            channel.shutdownNow().awaitTermination(5, TimeUnit.SECONDS);
        }
    }
}
