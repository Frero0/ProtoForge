package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;

import io.grpc.Server;
import io.grpc.netty.NettyServerBuilder;
import io.grpc.stub.StreamObserver;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.GetWorkOrderSpecificationResponse;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc.WorkOrderSpecificationsBlockingStub;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.ssl.SslAutoConfiguration;
import org.springframework.boot.grpc.client.autoconfigure.GrpcClientAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Configuration;
import org.springframework.grpc.client.ImportGrpcClients;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** AC16-01: the client starter makes a real call through the network with the classes generated from the contract. */
@SpringBootTest(classes = GrpcClientStarterTest.TrialClient.class, webEnvironment = SpringBootTest.WebEnvironment.NONE)
class GrpcClientStarterTest {
    @Configuration(proxyBeanMethods = false)
    @ImportAutoConfiguration({SslAutoConfiguration.class, GrpcClientAutoConfiguration.class})
    @ImportGrpcClients(target = "trial", types = WorkOrderSpecificationsBlockingStub.class)
    static class TrialClient {}

    private static Server server;

    /** The other side of the call exists only here: this service offers nothing in gRPC. */
    @DynamicPropertySource
    static void server(DynamicPropertyRegistry registry) throws IOException {
        server = NettyServerBuilder.forAddress(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), 0))
            .addService(new WorkOrderSpecificationsGrpc.WorkOrderSpecificationsImplBase() {
                @Override public void getWorkOrderSpecification(GetWorkOrderSpecificationRequest request, StreamObserver<GetWorkOrderSpecificationResponse> observer) {
                    observer.onNext(GetWorkOrderSpecificationResponse.newBuilder().setWorkOrderId(request.getWorkOrderId())
                        .setSpecificationRevision(1).setTolerances("±0,1 mm").build());
                    observer.onCompleted();
                }
            }).build().start();
        registry.add("spring.grpc.client.channel.trial.target", () -> "static://127.0.0.1:" + server.getPort());
    }

    @AfterAll
    static void stop() throws InterruptedException { server.shutdownNow().awaitTermination(5, TimeUnit.SECONDS); }

    @Autowired WorkOrderSpecificationsBlockingStub stub;

    @Test
    void callsThroughTheNetwork() {
        var response = stub.withDeadlineAfter(10, TimeUnit.SECONDS)
            .getWorkOrderSpecification(GetWorkOrderSpecificationRequest.newBuilder().setWorkOrderId(Events.PF026.toString()).build());
        assertThat(response.getWorkOrderId()).isEqualTo(Events.PF026.toString());
        assertThat(response.getSpecificationRevision()).isEqualTo(1);
        assertThat(response.getTolerances()).isEqualTo("±0,1 mm");
    }
}
