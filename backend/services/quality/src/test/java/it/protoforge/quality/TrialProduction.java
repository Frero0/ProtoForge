package it.protoforge.quality;

import io.grpc.Metadata;
import io.grpc.Server;
import io.grpc.ServerCall;
import io.grpc.ServerCallHandler;
import io.grpc.ServerInterceptor;
import io.grpc.Status;
import io.grpc.netty.NettyServerBuilder;
import io.grpc.stub.StreamObserver;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.GetWorkOrderSpecificationResponse;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;
import java.util.function.BiConsumer;
import tools.jackson.databind.JsonNode;

/** The other side of the call, on a real port: it does what the test says and remembers every call received. */
final class TrialProduction implements AutoCloseable {
    interface Behaviour extends BiConsumer<GetWorkOrderSpecificationRequest, StreamObserver<GetWorkOrderSpecificationResponse>> {}

    private static final JsonNode DATA = Events.read("contracts/work-order-specification/work-order-specification-demo-data.json");
    static final Behaviour SILENT = (request, observer) -> {};
    static final Behaviour ANSWERS = (request, observer) -> {
        boolean first = request.getWorkOrderId().equalsIgnoreCase(Events.PF026.toString());
        answer(message(DATA.at("/examples/" + (first ? "pf026" : "pfDemo005")))).accept(request, observer);
    };

    /** The "authorization" of every call, in order. */
    final List<String> calls = new CopyOnWriteArrayList<>();
    volatile Behaviour behaviour = ANSWERS;
    private final Server server;

    TrialProduction(String address, int port) throws IOException {
        server = NettyServerBuilder.forAddress(new InetSocketAddress(InetAddress.getByName(address), port))
            .addService(new WorkOrderSpecificationsGrpc.WorkOrderSpecificationsImplBase() {
                @Override public void getWorkOrderSpecification(GetWorkOrderSpecificationRequest request, StreamObserver<GetWorkOrderSpecificationResponse> observer) {
                    behaviour.accept(request, observer);
                }
            }).intercept(new ServerInterceptor() {
                @Override public <Q, R> ServerCall.Listener<Q> interceptCall(ServerCall<Q, R> call, Metadata headers, ServerCallHandler<Q, R> next) {
                    calls.add(String.valueOf(headers.get(Metadata.Key.of("authorization", Metadata.ASCII_STRING_MARSHALLER))));
                    return next.startCall(call, headers);
                }
            }).build().start();
    }
    TrialProduction() throws IOException { this("127.0.0.1", 0); }

    int port() { return server.getPort(); }
    @Override public void close() throws InterruptedException { server.shutdownNow().awaitTermination(5, TimeUnit.SECONDS); }

    static Behaviour answer(GetWorkOrderSpecificationResponse response) {
        return (request, observer) -> { observer.onNext(response); observer.onCompleted(); };
    }
    static Behaviour refuse(Status.Code code) {
        return (request, observer) -> observer.onError(code.toStatus().withDescription("testo riservato").asRuntimeException());
    }
    /** From the JSON notation of the dataset; an absent field stays absent. */
    static GetWorkOrderSpecificationResponse message(JsonNode v) {
        return GetWorkOrderSpecificationResponse.newBuilder().setWorkOrderId(v.path("workOrderId").asString("")).setSpecificationId(v.path("specificationId").asString(""))
            .setSpecificationRevision(v.path("specificationRevision").asInt(0)).setTitle(v.path("title").asString("")).setMaterialCode(v.path("materialCode").asString(""))
            .setTolerances(v.path("tolerances").asString("")).build();
    }
}
