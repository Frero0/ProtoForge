package it.protoforge.production.api;

import io.grpc.Status;
import io.grpc.stub.StreamObserver;
import it.protoforge.production.application.OrderSpecifications;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.GetWorkOrderSpecificationResponse;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * The only gRPC call of the service (ADR-0012), made by Quality. Token and role are checked before the request gets
 * here, by GrpcSecurityConfiguration; whatever is thrown becomes a status in {@link SpecificationErrors}.
 */
@Component
class SpecificationService extends WorkOrderSpecificationsGrpc.WorkOrderSpecificationsImplBase {
    private final OrderSpecifications specifications;
    SpecificationService(OrderSpecifications specifications) { this.specifications = specifications; }

    @Override
    public void getWorkOrderSpecification(GetWorkOrderSpecificationRequest request, StreamObserver<GetWorkOrderSpecificationResponse> observer) {
        var s = specifications.read(uuid(request.getWorkOrderId()));
        observer.onNext(GetWorkOrderSpecificationResponse.newBuilder().setWorkOrderId(s.workOrderId().toString())
                .setSpecificationId(s.id()).setSpecificationRevision(s.revision()).setTitle(s.title())
                .setMaterialCode(s.materialCode()).setTolerances(s.tolerances()).build());
        observer.onCompleted();
    }

    private static UUID uuid(String value) {
        if (!value.matches("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")) {
            throw Status.INVALID_ARGUMENT.asRuntimeException();
        }
        return UUID.fromString(value);
    }
}
