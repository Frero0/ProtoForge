package it.protoforge.production;

import io.grpc.stub.StreamObserver;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.GetWorkOrderSpecificationResponse;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.ssl.SslAutoConfiguration;
import org.springframework.boot.grpc.server.autoconfigure.GrpcServerAutoConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * A server opened by the starter with a service that exists only in the tests: the one of Production arrives together
 * with its own checks. It gives the answer it is told to give, by default the example of the dataset.
 */
@Configuration(proxyBeanMethods = false)
@ImportAutoConfiguration({SslAutoConfiguration.class, GrpcServerAutoConfiguration.class})
class TrialSpecifications {
    static final GetWorkOrderSpecificationResponse EXAMPLE = example();
    volatile GetWorkOrderSpecificationResponse answer = EXAMPLE;

    @Bean
    WorkOrderSpecificationsGrpc.WorkOrderSpecificationsImplBase trialService() {
        return new WorkOrderSpecificationsGrpc.WorkOrderSpecificationsImplBase() {
            @Override public void getWorkOrderSpecification(GetWorkOrderSpecificationRequest request, StreamObserver<GetWorkOrderSpecificationResponse> observer) {
                observer.onNext(answer);
                observer.onCompleted();
            }
        };
    }

    private static GetWorkOrderSpecificationResponse example() {
        var e = Events.MAPPER.readTree(ContractSchema.ROOT.resolve("contracts/work-order-specification/work-order-specification-demo-data.json").toFile()).at("/examples/pf026");
        return GetWorkOrderSpecificationResponse.newBuilder().setWorkOrderId(e.get("workOrderId").asString())
            .setSpecificationId(e.get("specificationId").asString()).setSpecificationRevision(e.get("specificationRevision").asInt())
            .setTitle(e.get("title").asString()).setMaterialCode(e.get("materialCode").asString()).setTolerances(e.get("tolerances").asString()).build();
    }
}
