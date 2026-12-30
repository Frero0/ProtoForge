package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;

import io.grpc.Grpc;
import io.grpc.InsecureChannelCredentials;
import io.grpc.stub.StreamObserver;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.GetWorkOrderSpecificationResponse;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.ssl.SslAutoConfiguration;
import org.springframework.boot.grpc.server.autoconfigure.GrpcServerAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.grpc.server.lifecycle.GrpcServerLifecycle;

/** AC16-01: the server starter answers a real call through the network with the classes generated from the contract. */
@SpringBootTest(classes = GrpcServerStarterTest.TrialServer.class, webEnvironment = SpringBootTest.WebEnvironment.NONE,
    properties = {"spring.grpc.server.address=127.0.0.1", "spring.grpc.server.port=0"})
class GrpcServerStarterTest {
    /** Exists only here: the service of Production arrives together with its own checks. */
    @Configuration(proxyBeanMethods = false)
    @ImportAutoConfiguration({SslAutoConfiguration.class, GrpcServerAutoConfiguration.class})
    static class TrialServer {
        @Bean
        WorkOrderSpecificationsGrpc.WorkOrderSpecificationsImplBase trialService() {
            return new WorkOrderSpecificationsGrpc.WorkOrderSpecificationsImplBase() {
                @Override public void getWorkOrderSpecification(GetWorkOrderSpecificationRequest request, StreamObserver<GetWorkOrderSpecificationResponse> observer) {
                    observer.onNext(GetWorkOrderSpecificationResponse.newBuilder().setWorkOrderId(request.getWorkOrderId())
                        .setSpecificationRevision(1).setTolerances("±0,1 mm").build());
                    observer.onCompleted();
                }
            };
        }
    }

    @Autowired GrpcServerLifecycle server;

    @Test
    void answersThroughTheNetwork() throws Exception {
        var channel = Grpc.newChannelBuilderForAddress("127.0.0.1", server.getPort(), InsecureChannelCredentials.create()).build();
        try {
            var response = WorkOrderSpecificationsGrpc.newBlockingStub(channel).withDeadlineAfter(10, TimeUnit.SECONDS)
                .getWorkOrderSpecification(GetWorkOrderSpecificationRequest.newBuilder().setWorkOrderId(Events.PF026.toString()).build());
            assertThat(response.getWorkOrderId()).isEqualTo(Events.PF026.toString());
            assertThat(response.getSpecificationRevision()).isEqualTo(1);
            assertThat(response.getTolerances()).isEqualTo("±0,1 mm");
        } finally {
            channel.shutdownNow().awaitTermination(5, TimeUnit.SECONDS);
        }
    }
}
