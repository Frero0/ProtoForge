package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;

import com.google.protobuf.Descriptors.FieldDescriptor;
import io.grpc.CallOptions;
import io.grpc.Channel;
import io.grpc.ClientInterceptors;
import io.grpc.Grpc;
import io.grpc.InsecureChannelCredentials;
import io.grpc.ManagedChannel;
import io.grpc.Metadata;
import io.grpc.MethodDescriptor;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.stub.ClientCalls;
import io.grpc.stub.MetadataUtils;
import it.protoforge.production.application.OrderStore;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.GetWorkOrderSpecificationResponse;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.grpc.server.autoconfigure.GrpcServerExecutorProvider;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.event.EventListener;
import org.springframework.core.io.support.PropertiesLoaderUtils;
import org.springframework.grpc.server.lifecycle.GrpcServerStartedEvent;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtDecoders;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.SupplierJwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import tools.jackson.databind.JsonNode;

/** AC16-02…05: the read offered to Quality, called through the network with the real server, signed tokens and PostgreSQL. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(SpecificationGrpcTests.OneThread.class)
@ExtendWith(OutputCaptureExtension.class)
class SpecificationGrpcTests {
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static final String ORDERS = "/api/production/work-orders";
    private static final JsonNode DATA = Events.read("contracts/work-order-specification/work-order-specification-demo-data.json");
    private static final Metadata.Key<String> AUTHORIZATION = Metadata.Key.of("authorization", Metadata.ASCII_STRING_MARSHALLER);

    /** Every call runs on the same thread, which would keep the identity of the previous one if nobody removed it. */
    @TestConfiguration
    static class OneThread {
        final ExecutorService thread = Executors.newSingleThreadExecutor();
        GrpcServerStartedEvent started;
        @Bean GrpcServerExecutorProvider oneThread() { return () -> thread; }
        @EventListener void started(GrpcServerStartedEvent event) { started = event; }
        @jakarta.annotation.PreDestroy void stop() { thread.shutdownNow(); }
    }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> PlanningDatabase.url("production"));
        registry.add("spring.datasource.username", () -> "production_app");
        registry.add("spring.datasource.password", () -> "production-test-only");
        Tokens.register(registry);
    }

    @LocalServerPort int port;
    @Autowired OneThread server;
    @Autowired List<RequestMappingHandlerMapping> routes;
    @MockitoSpyBean OrderStore store;
    @MockitoSpyBean JwtDecoder decoder;
    private ManagedChannel channel;

    @BeforeEach
    void open() { channel = Grpc.newChannelBuilderForAddress("127.0.0.1", server.started.getPort(), InsecureChannelCredentials.create()).build(); }
    @AfterEach
    void close() throws InterruptedException { channel.shutdownNow().awaitTermination(5, TimeUnit.SECONDS); }

    // ---------------------------------------------------------------- calls

    private Channel with(String authorization) {
        if (authorization == null) return channel;
        var headers = new Metadata();
        headers.put(AUTHORIZATION, authorization);
        return ClientInterceptors.intercept(channel, MetadataUtils.newAttachHeadersInterceptor(headers));
    }
    private static String quality() { return "Bearer " + Tokens.withRole("quality"); }

    private GetWorkOrderSpecificationResponse read(Object order, String authorization) {
        return WorkOrderSpecificationsGrpc.newBlockingStub(with(authorization)).withDeadlineAfter(15, TimeUnit.SECONDS)
                .getWorkOrderSpecification(GetWorkOrderSpecificationRequest.newBuilder().setWorkOrderId(order.toString()).build());
    }

    private static final List<String> DESCRIPTIONS = List.of("Token assente o non valido", "Ruolo quality mancante",
            "Identificativo della commessa non valido", "Servizio temporaneamente non disponibile", "Commessa non trovata", "Errore interno");

    /** The status of a refused call, which says nothing more than its fixed description. */
    private Status.Code refused(Runnable call) {
        try {
            call.run();
            return Status.Code.OK;
        } catch (StatusRuntimeException e) {
            assertThat(DESCRIPTIONS).contains(e.getStatus().getDescription());
            assertThat(e.getTrailers().keys()).allMatch(k -> List.of("content-type", "grpc-encoding", "grpc-accept-encoding").contains(k));
            return e.getStatus().getCode();
        }
    }
    private Status.Code status(Object order, String authorization) { return refused(() -> read(order, authorization)); }

    private HttpResponse<String> http(String method, String path, String body, String role) throws Exception {
        return CLIENT.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + Tokens.withRole(role)).header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
    /** A new order made from the prerequisites of a dataset example, as Production sees it. */
    private JsonNode order(String example) throws Exception {
        boolean first = example.equals("pf026");
        var created = http("POST", ORDERS, "{\"code\":\"SPEC-" + UUID.randomUUID().toString().substring(0, 20).toUpperCase() + "\",\"quantity\":" + (first ? 20 : 5)
                + ",\"specificationId\":\"SPEC-DEMO-0" + (first ? "26" : "05") + "\",\"specificationRevision\":" + (first ? 1 : 2)
                + ",\"quoteId\":\"QUOTE-DEMO-0" + (first ? "26" : "05") + "\"}", "production");
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        return Events.MAPPER.readTree(http("GET", created.headers().firstValue("Location").orElseThrow(), null, "production").body());
    }
    private String anOrder() throws Exception { return order("pf026").get("id").asString(); }

    // ---------------------------------------------------------------- AC16-02

    @ParameterizedTest
    @ValueSource(strings = {"pf026", "pfDemo005"})
    void theSpecificationIsTheOneSavedInTheOrder(String name) throws Exception {
        var order = order(name);
        var response = read(order.get("id").asString(), quality());
        // The same text the role production reads in REST, and the one expected by the dataset for this example.
        assertThat(response.getWorkOrderId()).isEqualTo(order.get("id").asString());
        for (var source : List.of(order.get("specification"), DATA.at("/examples/" + name))) {
            boolean rest = source.has("id");
            assertThat(response.getSpecificationId()).isEqualTo(source.get(rest ? "id" : "specificationId").asString());
            assertThat(response.getSpecificationRevision()).isEqualTo(source.get(rest ? "revision" : "specificationRevision").asInt());
            assertThat(response.getTitle()).isEqualTo(source.get("title").asString());
            assertThat(response.getMaterialCode()).isEqualTo(source.get("materialCode").asString());
            assertThat(response.getTolerances()).isEqualTo(source.get("tolerances").asString()).contains("±");
        }
        assertThat(response.getAllFields().keySet()).extracting(FieldDescriptor::getName)
                .containsExactly("work_order_id", "specification_id", "specification_revision", "title", "material_code", "tolerances");
        assertThat(response.getUnknownFields().asMap()).isEmpty();
        assertThat(response.toString()).doesNotContain("QUOTE", order.get("code").asString());
        assertThat(read(order.get("id").asString().toUpperCase(), quality())).as("ID in maiuscolo").isEqualTo(response);
    }

    // ---------------------------------------------------------------- AC16-03

    /** The callers of the dataset, with the tokens they may present. */
    private static List<String> tokens(String caller) {
        return switch (caller) {
            case "nessun token" -> java.util.Arrays.asList(null, "Bearer ", "Basic dXRlbnRlOnBhc3N3b3Jk", Tokens.withRole("quality"));
            case "token malformato, scaduto, con firma o emittente errati" ->
                List.of("Bearer not-a-jwt", "Bearer " + Tokens.expired(), "Bearer " + Tokens.signedByAnother(), "Bearer " + Tokens.fromAnotherIssuer());
            case "token valido senza audience protoforge-production" -> List.of("Bearer " + Tokens.forAudience("protoforge-quality"));
            case "production-demo", "maintenance-demo", "viewer-demo", "quality-demo" -> List.of("Bearer " + Tokens.withRole(caller.replace("-demo", "")));
            case "persona con i ruoli production e quality" -> List.of("Bearer " + Tokens.withRoles("production", "quality"));
            default -> throw new AssertionError("Chiamante non previsto: " + caller);
        };
    }

    @Test
    void everyCallerOfTheDatasetGetsItsStatusBeforeAnyOtherCheck(CapturedOutput output) throws Exception {
        String order = anOrder();
        var matrix = DATA.at("/permissions/grpc/matrix");
        assertThat(matrix.size()).isEqualTo(8);
        var used = new ArrayList<String>();
        for (var row : matrix) {
            String expected = row.get("grpcStatus").asString();
            boolean admitted = expected.equals("esito di dominio della chiamata");
            for (String token : tokens(row.get("caller").asString())) {
                assertThat(status(order, token)).as(row.toString()).hasToString(admitted ? "OK" : expected);
                assertThat(status(UUID.randomUUID(), token)).as(row.toString()).hasToString(admitted ? "NOT_FOUND" : expected);
                assertThat(status("non-un-uuid", token)).as(row.toString()).hasToString(admitted ? "INVALID_ARGUMENT" : expected);
                if (token != null && token.length() > 20) used.add(token.substring(token.indexOf(' ') + 1));
            }
        }
        assertThat(used).hasSizeGreaterThan(8);
        for (String token : used) for (String part : token.split("\\.")) assertThat(output.getAll()).doesNotContain(part);
    }

    @Test
    void theIdentityOfACallIsNotLeftToTheNextOne() throws Exception {
        String order = anOrder();
        for (int i = 0; i < 3; i++) {
            assertThat(status(order, quality())).isEqualTo(Status.Code.OK);
            assertThat(status(order, null)).isEqualTo(Status.Code.UNAUTHENTICATED);
            assertThat(status("non-un-uuid", quality())).isEqualTo(Status.Code.INVALID_ARGUMENT);
            assertThat(server.thread.submit(() -> SecurityContextHolder.getContext().getAuthentication()).get(5, TimeUnit.SECONDS)).isNull();
        }
    }

    // ---------------------------------------------------------------- AC16-04

    private static final MethodDescriptor.Marshaller<byte[]> BYTES = new MethodDescriptor.Marshaller<>() {
        @Override public InputStream stream(byte[] value) { return new ByteArrayInputStream(value); }
        @Override public byte[] parse(InputStream stream) {
            try { return stream.readAllBytes(); } catch (IOException e) { throw new java.io.UncheckedIOException(e); }
        }
    };

    @ParameterizedTest
    @ValueSource(strings = {"protoforge.production.specification.v1.WorkOrderSpecifications/DeleteWorkOrderSpecification",
            "protoforge.production.v1.WorkOrders/GetWorkOrder", "grpc.reflection.v1.ServerReflection/ServerReflectionInfo",
            "grpc.reflection.v1alpha.ServerReflection/ServerReflectionInfo", "grpc.health.v1.Health/Check", "grpc.health.v1.Health/Watch"})
    void anyOtherMethodIsUnknownWithOrWithoutToken(String name) {
        var method = MethodDescriptor.newBuilder(BYTES, BYTES).setType(MethodDescriptor.MethodType.UNARY).setFullMethodName(name).build();
        for (String token : java.util.Arrays.asList(null, "Bearer not-a-jwt", quality())) {
            assertThatThrownBy(() -> ClientCalls.blockingUnaryCall(with(token), method, CallOptions.DEFAULT.withDeadlineAfter(10, TimeUnit.SECONDS), new byte[0]))
                    .isInstanceOfSatisfying(StatusRuntimeException.class, e -> assertThat(e.getStatus().getCode()).isEqualTo(Status.Code.UNIMPLEMENTED));
        }
        assertThat(server.started.getServer().getServices()).as("un solo servizio").hasSize(1);
    }

    /** Refused by the library while it reads the message, outside the handler of the errors: the status is its own. */
    @Test
    void anUnreadableMessageSaysNothing(CapturedOutput output) {
        var method = MethodDescriptor.newBuilder(BYTES, BYTES).setType(MethodDescriptor.MethodType.UNARY)
                .setFullMethodName(WorkOrderSpecificationsGrpc.getGetWorkOrderSpecificationMethod().getFullMethodName()).build();
        byte[] unreadable = {10, 127, 'x'};
        String token = quality();
        for (var expected : java.util.Map.of("", Status.Code.UNAUTHENTICATED, token, Status.Code.UNKNOWN).entrySet()) {
            assertThatThrownBy(() -> ClientCalls.blockingUnaryCall(with(expected.getKey().isEmpty() ? null : token), method, CallOptions.DEFAULT.withDeadlineAfter(10, TimeUnit.SECONDS), unreadable))
                    .isInstanceOfSatisfying(StatusRuntimeException.class, e -> {
                        assertThat(e.getStatus().getCode()).isEqualTo(expected.getValue());
                        assertThat(e.getStatus().getDescription()).isIn("Token assente o non valido", "Application error processing RPC");
                    });
        }
        assertThat(output.getAll()).doesNotContain(token.substring(7));
    }

    @Test
    void theRoleQualityStillOpensNoRestRoute() throws Exception {
        String order = anOrder();
        int checked = 0;
        for (var mapping : routes) for (var route : mapping.getHandlerMethods().keySet()) for (String pattern : route.getPatternValues()) {
            if (!pattern.startsWith("/api/")) continue;
            String path = Pattern.compile("\\{[^}]*}").matcher(pattern.replace("{orderId}", order)).replaceAll("1");
            for (var method : route.getMethodsCondition().getMethods()) {
                assertThat(http(method.name(), path, method.name().equals("GET") ? null : "{}", "quality").statusCode()).as(method + " " + path).isEqualTo(403);
                checked++;
            }
        }
        assertThat(checked).as("rotte REST di Produzione").isGreaterThanOrEqualTo(12);
    }

    // ---------------------------------------------------------------- AC16-05

    @Test
    void aWrongIdentifierOrAnAbsentOrder() {
        for (String id : List.of("", "1", "1-1-1-1-1", UUID.randomUUID() + "0", UUID.randomUUID() + "\n", UUID.randomUUID().toString().replace("-", ""))) {
            assertThat(status(id, quality())).as(id).isEqualTo(Status.Code.INVALID_ARGUMENT);
        }
        assertThat(status(UUID.randomUUID(), quality())).isEqualTo(Status.Code.NOT_FOUND);
    }

    @Test
    void aDatabaseOutageIsBoundedAndRecovers(CapturedOutput output) throws Exception {
        String order = anOrder(), token = quality();
        int before = output.length();
        var docker = PlanningDatabase.POSTGRES.getDockerClient();
        docker.pauseContainerCmd(PlanningDatabase.POSTGRES.getContainerId()).exec();
        try {
            for (int i = 0; i < 2; i++) {
                long start = System.nanoTime();
                assertThat(status(order, token)).isEqualTo(Status.Code.UNAVAILABLE);
                assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(10));
            }
            // What comes before in the order of the contract does not need the database.
            assertThat(status(order, null)).isEqualTo(Status.Code.UNAUTHENTICATED);
            assertThat(status(order, "Bearer " + Tokens.withRole("production"))).isEqualTo(Status.Code.PERMISSION_DENIED);
            assertThat(status("non-un-uuid", token)).isEqualTo(Status.Code.INVALID_ARGUMENT);
        } finally {
            docker.unpauseContainerCmd(PlanningDatabase.POSTGRES.getContainerId()).exec();
        }
        assertThat(status(order, token)).isEqualTo(Status.Code.OK);
        // The persistence libraries log the outage in their own way, as for the REST routes.
        assertThat(output.toString().substring(before)).contains("Specifica non leggibile: UNAVAILABLE").doesNotContain(token.substring(7));
    }

    @Test
    void anUnexpectedErrorSaysNothing(CapturedOutput output) {
        String token = quality();
        int before = output.length();
        for (var error : List.of(new IllegalStateException("testo riservato", new RuntimeException("select * from work_orders")), new StackOverflowError("testo riservato"))) {
            doThrow(error).when(store).find(any());
            assertThat(status(UUID.randomUUID(), token)).isEqualTo(Status.Code.INTERNAL);
        }
        assertThat(output.toString().substring(before)).contains("Specifica non leggibile: INTERNAL ", "java.lang.IllegalStateException < java.lang.RuntimeException", "java.lang.StackOverflowError")
                .doesNotContain("testo riservato", "work_orders", token.substring(7), "\tat ");
    }

    @Test
    void unreachableKeysAreAFaultAndNotARefusal(CapturedOutput output) throws Exception {
        String dead;
        try (var free = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"))) { dead = "http://127.0.0.1:" + free.getLocalPort(); }
        // With the address of the keys, as in the container, and with the issuer alone, as in development.
        var decoders = List.of(NimbusJwtDecoder.withJwkSetUri(dead + "/jwks").build(), new SupplierJwtDecoder(() -> JwtDecoders.fromIssuerLocation(dead)));
        String token = quality();
        int before = output.length();
        for (JwtDecoder unreachable : decoders) {
            doAnswer(call -> unreachable.decode(call.getArgument(0))).when(decoder).decode(anyString());
            assertThat(status(UUID.randomUUID(), token)).as(unreachable.getClass().getSimpleName()).isEqualTo(Status.Code.UNAVAILABLE);
            assertThat(status(UUID.randomUUID(), null)).isEqualTo(Status.Code.UNAUTHENTICATED);
        }
        assertThat(output.toString().substring(before)).contains("Specifica non leggibile: UNAVAILABLE").doesNotContain(token.substring(7), dead);
    }

    // ---------------------------------------------------------------- where it listens

    @Test
    void listensOnlyOnTheLoopbackAddress() throws Exception {
        assertThat(server.started.getServer().getListenSockets()).allSatisfy(a -> assertThat(((InetSocketAddress) a).getAddress().getHostAddress()).isEqualTo("127.0.0.1"));
        for (var network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (network.isLoopback() || !network.isUp()) continue;
            for (var address : Collections.list(network.getInetAddresses())) {
                try (var socket = new Socket()) {
                    assertThatThrownBy(() -> socket.connect(new InetSocketAddress(address, server.started.getPort()), 1000)).as(address.toString()).isInstanceOf(IOException.class);
                }
            }
        }
        // The tests take a free port: these are the values of the service.
        var service = PropertiesLoaderUtils.loadAllProperties("application.properties");
        assertThat(service.getProperty("spring.grpc.server.address")).isEqualTo("${PRODUCTION_GRPC_ADDRESS:127.0.0.1}");
        assertThat(service.getProperty("spring.grpc.server.port")).isEqualTo("${PRODUCTION_GRPC_PORT:9090}");
    }
}
