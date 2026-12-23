package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import it.protoforge.production.application.InventoryGateway;
import it.protoforge.production.application.IncomingEvents.Result;
import it.protoforge.production.application.MachineFacts;
import it.protoforge.production.application.WorkPlanning;
import it.protoforge.production.infrastructure.messaging.EventReader;
import it.protoforge.production.infrastructure.persistence.JpaPlanStore;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.sql.DriverManager;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * TSK-09 over HTTP with the real JWT decoder and real PostgreSQL: the dataset scenarios and races, permissions,
 * validation and failures. Every planning response is validated against the OpenAPI of the contract.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(WorkPlanningTests.Inventory.class)
class WorkPlanningTests {
    private static final String ISSUER = "https://issuer.example.invalid/realm";
    private static final RSAKey KEY = key();
    private static final HttpServer JWKS = jwks();
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static final String ORDERS = "/api/production/work-orders";

    @TestConfiguration
    static class Inventory {
        @Bean @Primary FakeInventory fakeInventory() { return new FakeInventory(); }
    }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> PlanningDatabase.url("production"));
        registry.add("spring.datasource.username", () -> "production_app");
        registry.add("spring.datasource.password", () -> "production-test-only");
        registry.add("spring.security.oauth2.resourceserver.jwt.issuer-uri", () -> ISSUER);
        registry.add("spring.security.oauth2.resourceserver.jwt.jwk-set-uri", () -> "http://127.0.0.1:" + JWKS.getAddress().getPort() + "/jwks");
        registry.add("spring.jpa.properties.hibernate.session_factory.statement_inspector", StatementPause.class::getName);
    }

    @AfterAll static void stop() { JWKS.stop(0); }

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired JsonMapper mapper;
    @Autowired FakeInventory inventory;
    @Autowired WorkPlanning planning;
    @Autowired MachineFacts facts;
    @Autowired EventReader reader;
    @MockitoSpyBean JpaPlanStore store;
    private ContractSchema contract;
    private JsonNode data;

    @BeforeEach
    void isolate() throws Exception {
        contract = ContractSchema.load(mapper, "contracts/work-planning/work-planning-v1.openapi.json");
        data = mapper.readTree(ContractSchema.ROOT.resolve("contracts/work-planning/work-planning-demo-data.json").toFile());
        // Each scenario starts from an isolated environment: no plan rows and the initial stock.
        StatementPause.disarm();
        jdbc.execute("DELETE FROM work_plan_completions; DELETE FROM work_plan_assignments; DELETE FROM work_plan_operations; DELETE FROM machine_states");
        inventory.reset();
    }

    // ---------------------------------------------------------------- HTTP

    record Response(int status, JsonNode body, String media) {}

    private Response send(String method, String path, String body, String token, String media) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.header("Content-Type", media);
        request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        var r = CLIENT.send(request.build(), HttpResponse.BodyHandlers.ofString());
        var json = r.body().isEmpty() ? null : mapper.readTree(r.body());
        var response = new Response(r.statusCode(), json, r.headers().firstValue("Content-Type").orElse(""));
        conforms(method, path, response);
        return response;
    }
    private Response send(String method, String path, String body) throws Exception {
        return send(method, path, body, production(), "application/json");
    }

    /** Planning responses must match an outcome of the OpenAPI, Problem included; 401/403 bodies are not contractual. */
    private void conforms(String method, String path, Response r) {
        String template = path.equals("/api/production/resources") ? path
                : path.matches(ORDERS + "/[^/]+/work-plan") ? ORDERS + "/{orderId}/work-plan"
                : path.matches(ORDERS + "/[^/]+/work-plan/operations/[^/]+/(assignment|completion)")
                        ? ORDERS + "/{orderId}/work-plan/operations/{sequence}/" + path.substring(path.lastIndexOf('/') + 1) : null;
        if (template == null || r.status() == 401 || r.status() == 403) return;
        String media = r.status() < 400 ? "application/json" : "application/problem+json";
        assertThat(r.media()).as(r.body() + "").startsWith(media);
        contract.validate(r.body(), contract.response(template, method.toLowerCase(), r.status(), media));
        if (r.status() >= 400) assertThat(r.body().toString()).doesNotContain("SQL", "jdbc", "Exception", "hibernate", "at it.");
        if (path.endsWith("/work-plan") && r.status() == 200) semanticPlan(r.body());
        if (r.status() == 200 && (path.endsWith("/assignment") || path.endsWith("/completion"))) semanticOperation(r.body());
    }

    private void problem(Response r, int status, String code) {
        assertThat(r.status()).as(r.body() + "").isEqualTo(status);
        assertThat(r.body().get("code").asString()).isEqualTo(code);
    }

    // ---------------------------------------------------------------- semantic rules the schemas cannot express

    private static List<String> semanticErrors(JsonNode op) {
        var errors = new ArrayList<String>();
        var history = op.get("assignments");
        for (int i = 1; i < history.size(); i++) {
            if (history.get(i).get("operationVersion").asLong() <= history.get(i - 1).get("operationVersion").asLong()) errors.add("history");
        }
        String status = op.get("status").asString();
        if (!status.equals("COMPLETED") && op.has("completion")) errors.add("completion before completed");
        if (status.equals("ASSIGNED") && op.get("version").asLong() != history.get(history.size() - 1).get("operationVersion").asLong()) errors.add("assigned version");
        if (status.equals("COMPLETED")) {
            var last = history.get(history.size() - 1);
            var c = op.get("completion");
            if (c.get("operationVersion").asLong() != op.get("version").asLong() || op.get("version").asLong() != last.get("operationVersion").asLong() + 1) errors.add("completion version");
            if (!c.get("machineId").equals(last.get("machineId")) || !c.get("operatorId").equals(last.get("operatorId"))) errors.add("completion resources");
        }
        return errors;
    }
    private static List<String> semanticPlanErrors(JsonNode plan) {
        var errors = new ArrayList<String>();
        JsonNode next = null;
        for (var op : plan.get("operations")) {
            errors.addAll(semanticErrors(op));
            if (next == null && !op.get("status").asString().equals("COMPLETED")) next = op.get("sequence");
            if (op.get("status").asString().equals("ASSIGNED") && !op.get("sequence").equals(next)) errors.add("assigned not next");
        }
        if (!(next == null ? plan.get("nextSequence").isNull() : next.equals(plan.get("nextSequence")))) errors.add("nextSequence");
        return errors;
    }
    private static void semanticOperation(JsonNode op) { assertThat(semanticErrors(op)).isEmpty(); }
    private static void semanticPlan(JsonNode plan) { assertThat(semanticPlanErrors(plan)).isEmpty(); }

    @Test
    void validatorAndSemanticChecksRejectTheDatasetCounterexamples() {
        for (var c : data.get("validationCounterexamples")) {
            assertThat(contract.errors(c.get("value"), contract.component(c.get("schema").asString()))).as(c.get("id").asString()).isNotEmpty();
        }
        for (var name : List.of("operationAssigned", "operationReassigned", "operationCompleted")) {
            contract.validate(data.get("examples").get(name), contract.component("WorkOperation"));
        }
        for (var name : List.of("planInitial", "planAfterFirstOperation", "planNotReserved")) {
            contract.validate(data.get("examples").get(name), contract.component("WorkPlan"));
        }
        for (var name : List.of("resourcesInitial", "resourcesWithAssignment")) {
            contract.validate(data.get("examples").get(name), contract.component("WorkResources"));
        }
        for (var c : data.get("semanticCounterexamples")) {
            var v = c.get("value");
            assertThat(v.has("operations") ? semanticPlanErrors(v) : semanticErrors(v)).as(c.get("id").asString()).isNotEmpty();
        }
    }

    // ---------------------------------------------------------------- helpers on orders and reservations

    private JsonNode createOrder(JsonNode request) throws Exception {
        var body = (ObjectNode) request.deepCopy();
        body.put("code", "T09-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16).toUpperCase());
        var r = send("POST", ORDERS, body.toString());
        assertThat(r.status()).as(r.body() + "").isEqualTo(201);
        return r.body();
    }
    private JsonNode pf026() throws Exception { return createOrder(workOrders().at("/examples/create")); }
    private JsonNode pfDemo005() throws Exception { return createOrder(workOrders().at("/examples/secondCreate")); }
    private JsonNode workOrders() throws Exception {
        return mapper.readTree(ContractSchema.ROOT.resolve("contracts/production/work-orders-demo-data.json").toFile());
    }
    private Response reserve(String orderId) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + ORDERS + "/" + orderId + "/material-reservations"))
                .header("Authorization", "Bearer " + production()).header("Content-Type", "application/json")
                .header("Idempotency-Key", UUID.randomUUID().toString()).POST(HttpRequest.BodyPublishers.ofString("{}")).build();
        var r = CLIENT.send(request, HttpResponse.BodyHandlers.ofString());
        return new Response(r.statusCode(), mapper.readTree(r.body()), r.headers().firstValue("Content-Type").orElse(""));
    }
    private String reserved(String orderId) throws Exception {
        var r = reserve(orderId);
        assertThat(r.status()).as(r.body() + "").isEqualTo(201);
        return r.body().get("requestId").asString();
    }
    private Response release(String orderId, String requestId) throws Exception {
        return send("PUT", ORDERS + "/" + orderId + "/material-reservations/" + requestId + "/release", "{}");
    }
    private String assignment(JsonNode order, int sequence) { return ORDERS + "/" + order.get("id").asString() + "/work-plan/operations/" + sequence + "/assignment"; }
    private String completion(JsonNode order, int sequence) { return ORDERS + "/" + order.get("id").asString() + "/work-plan/operations/" + sequence + "/completion"; }
    private Response assign(JsonNode order, int sequence, String machine, String operator) throws Exception {
        return send("PUT", assignment(order, sequence), "{\"machineId\":\"" + machine + "\",\"operatorId\":\"" + operator + "\"}");
    }
    private Response complete(JsonNode order, int sequence) throws Exception { return send("POST", completion(order, sequence), "{}"); }
    private Response plan(JsonNode order) throws Exception { return send("GET", ORDERS + "/" + order.get("id").asString() + "/work-plan", null); }

    /** Everything the planning commands may write, plus the reservation attempts. */
    private List<Object> dump() {
        return List.of(jdbc.queryForList("SELECT * FROM work_plan_operations ORDER BY 1,2"),
                jdbc.queryForList("SELECT * FROM work_plan_assignments ORDER BY 1,2,3"),
                jdbc.queryForList("SELECT * FROM work_plan_completions ORDER BY 2,3"),
                jdbc.queryForList("SELECT * FROM machine_states ORDER BY 1"),
                jdbc.queryForList("SELECT id, status, state FROM material_attempts ORDER BY 1"));
    }
    private int rows(JsonNode order) {
        return jdbc.queryForObject("SELECT count(*) FROM work_plan_operations WHERE work_order_id=?::uuid", Integer.class, order.get("id").asString());
    }

    // ---------------------------------------------------------------- dataset scenarios

    @Test void scenarioSequenceReassignmentCompletion() throws Exception { scenario("pf026-sequence-reassignment-completion"); }
    @Test void scenarioMachineAndOperatorConflicts() throws Exception { scenario("machine-and-operator-conflicts"); }
    @Test void scenarioReleaseBlockedByPlan() throws Exception { scenario("release-blocked-by-plan"); }

    @Test
    void scenarioIncompatibleAndStoppedResources() throws Exception {
        var aliases = scenario("incompatible-and-stopped-resources");
        assertThat(rows(aliases.get("PF026"))).as("i rifiuti non creano righe").isZero();
    }

    @Test
    void scenarioMaterialsNotReserved() throws Exception {
        var aliases = scenario("materials-not-reserved");
        assertThat(rows(aliases.get("PF027"))).isZero();
    }

    /** Interprets a scenario of the dataset step by step; returns the created orders by alias. */
    private Map<String, JsonNode> scenario(String id) throws Exception {
        JsonNode scenario = null;
        for (var s : data.get("scenarios")) if (s.get("id").asString().equals(id)) scenario = s;
        assertThat(scenario).as(id).isNotNull();
        var orders = new HashMap<String, JsonNode>();
        var requests = new HashMap<String, String>();
        var steps = new HashMap<Integer, JsonNode>();
        var saved = new HashMap<String, JsonNode>();
        for (var step : scenario.get("setup")) step(step, orders, requests, steps, saved);
        for (var step : scenario.get("steps")) step(step, orders, requests, steps, saved);
        return orders;
    }

    /** The first stoppage of the machine, as Production receives it from Maintenance. */
    private void stopped(String machineId) {
        assertThat(facts.apply(reader.readMachine(Events.bytes(Events.stopped(machineId, 1, "BREAKDOWN"))))).isEqualTo(Result.APPLIED);
    }

    private void step(JsonNode step, Map<String, JsonNode> orders, Map<String, String> requests,
                      Map<Integer, JsonNode> steps, Map<String, JsonNode> saved) throws Exception {
        String action = step.get("action").asString();
        String alias = step.has("order") ? step.get("order").asString() : step.has("alias") ? step.get("alias").asString() : null;
        var expect = step.path("expect");
        var order = alias == null ? null : orders.get(alias);
        String label = step.has("n") ? "passo " + step.get("n").asInt() + " " + action : action;
        boolean readOnly = action.startsWith("get");
        boolean noRemote = !action.equals("reserveMaterials") && !(action.equals("releaseReservation") && expect.path("http").asInt() == 200);
        var before = dump();
        int calls = inventory.calls.get();
        Response r = null;
        switch (action) {
            case "createWorkOrder" -> {
                var request = step.get("request");
                if (request.isString()) {
                    var ref = request.asString().split("#");
                    request = mapper.readTree(ContractSchema.ROOT.resolve(ref[0]).toFile()).at(ref[1]);
                }
                orders.put(alias, createOrder(request));
                return;
            }
            case "reserveMaterials" -> {
                r = reserve(order.get("id").asString());
                String status = expect.get("status").asString();
                assertThat(r.status()).as(label + " " + r.body()).isEqualTo(status.equals("RESERVED") ? 201 : 409);
                if (status.equals("REJECTED")) {
                    assertThat(r.body().get("code").asString()).isEqualTo(expect.get("reasonCode").asString());
                    assertThat(r.body().at("/decision/status").asString()).isEqualTo("REJECTED");
                } else assertThat(r.body().get("status").asString()).isEqualTo("RESERVED");
                requests.put(alias, r.body().get("requestId").asString());
                return;
            }
            case "recordStoppage" -> { stopped(step.get("machineId").asString()); return; }
            case "releaseReservation" -> r = release(order.get("id").asString(), requests.get(alias));
            case "getWorkOrder" -> r = send("GET", ORDERS + "/" + order.get("id").asString(), null);
            case "getPlan" -> r = plan(order);
            case "getResources" -> r = send("GET", "/api/production/resources", null);
            case "assign" -> r = send("PUT", assignment(order, step.get("sequence").asInt()), step.get("body").toString());
            case "complete" -> r = complete(order, step.get("sequence").asInt());
            default -> throw new AssertionError(label);
        }
        var body = r.body();
        assertThat(r.status()).as(label + " " + body).isEqualTo(expect.get("http").asInt());
        steps.put(step.get("n").asInt(), body);
        if (expect.has("code")) assertThat(body.get("code").asString()).as(label).isEqualTo(expect.get("code").asString());
        if (expect.has("status")) assertThat(body.get("status").asString()).as(label).isEqualTo(expect.get("status").asString());
        if (expect.has("version")) assertThat(body.get("version").asLong()).as(label).isEqualTo(expect.get("version").asLong());
        if (expect.has("assignments")) assertThat(body.get("assignments").size()).as(label).isEqualTo(expect.get("assignments").asInt());
        if (expect.has("completionMachine")) assertThat(body.at("/completion/machineId").asString()).isEqualTo(expect.get("completionMachine").asString());
        if (expect.has("sameAsStep")) assertThat(body).as(label).isEqualTo(steps.get(expect.get("sameAsStep").asInt()));
        if (expect.has("materialsReserved")) assertThat(body.get("materialsReserved").asBoolean()).as(label).isEqualTo(expect.get("materialsReserved").asBoolean());
        if (expect.has("nextSequence")) assertThat(body.get("nextSequence")).as(label).isEqualTo(expect.get("nextSequence"));
        if (expect.has("operations")) {
            var actual = new ArrayList<String>();
            for (var op : body.get("operations")) actual.add(op.get("sequence") + " " + op.get("code").asString() + " " + op.get("status").asString() + " " + op.get("version"));
            var wanted = new ArrayList<String>();
            for (var op : expect.get("operations")) wanted.add(op.get("sequence") + " " + op.get("code").asString() + " " + op.get("status").asString() + " " + op.get("version"));
            assertThat(actual).as(label).isEqualTo(wanted);
        }
        for (var kind : List.of("machine", "operator")) {
            var wanted = expect.get(kind + "Assignment");
            if (wanted == null) continue;
            for (String resource : wanted.propertyNames()) {
                JsonNode actual = null;
                for (var x : body.get(kind + "s")) if (x.get("id").asString().equals(resource)) actual = x.get("currentAssignment");
                var w = wanted.get(resource);
                if (w.isNull()) assertThat(actual.isNull()).as(label + " " + resource).isTrue();
                else {
                    var holder = orders.get(w.get(0).asString());
                    assertThat(actual.get("workOrderId").asString()).as(label).isEqualTo(holder.get("id").asString());
                    assertThat(actual.get("workOrderCode").asString()).isEqualTo(holder.get("code").asString());
                    assertThat(actual.get("sequence").asInt()).isEqualTo(w.get(1).asInt());
                }
            }
        }
        if (expect.has("workOrderStatus")) assertThat(body.get("status").asString()).isEqualTo(expect.get("workOrderStatus").asString());
        if (expect.has("saveAs")) saved.put(expect.get("saveAs").asString(), body);
        if (expect.has("equalsSaved")) assertThat(body).as(label).isEqualTo(saved.get(expect.get("equalsSaved").asString()));
        if (expect.has("attemptStatus")) {
            var attempt = send("GET", ORDERS + "/" + order.get("id").asString() + "/material-reservations/" + requests.get(alias), null);
            assertThat(attempt.body().get("status").asString()).as(label).isEqualTo(expect.get("attemptStatus").asString());
        }
        if (expect.has("stock")) {
            for (String material : expect.get("stock").propertyNames()) {
                assertThat(inventory.available(material)).as(label + " " + material).isEqualTo(expect.get("stock").get(material).asString());
            }
        }
        // Reads and refusals leave the database untouched; planning never calls Inventory.
        if (readOnly || r.status() >= 400) assertThat(dump()).as(label + " database invariato").isEqualTo(before);
        if (noRemote) assertThat(inventory.calls.get()).as(label + " nessuna chiamata a Magazzino").isEqualTo(calls);
    }

    // ---------------------------------------------------------------- AC09-01, AC09-03, AC09-05

    @Test
    void readsAreSideEffectFreeAndResourcesMatchTheDataset() throws Exception {
        var order = pf026();
        var r = plan(order);
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.body().get("materialsReserved").asBoolean()).isFalse();
        assertThat(rows(order)).isZero();
        var resources = send("GET", "/api/production/resources", null).body();
        var expected = data.get("examples").get("resourcesInitial");
        assertThat(resources).isEqualTo(expected);
        problem(send("GET", ORDERS + "/" + UUID.randomUUID() + "/work-plan", null), 404, "ORDER_NOT_FOUND");
        // The packaged registry is the contract dataset itself.
        assertThat(Files.readAllBytes(java.nio.file.Path.of("target/classes/demo/work-planning-demo-data.json")))
                .isEqualTo(Files.readAllBytes(ContractSchema.ROOT.resolve("contracts/work-planning/work-planning-demo-data.json")));
    }

    @Test
    void availabilityComesFromTheEventsOfMaintenance() throws Exception {
        var order = pfDemo005();
        reserved(order.get("id").asString());
        stopped("MC-CNC-01");
        problem(assign(order, 1, "MC-CNC-01", "OP-04"), 409, "MACHINE_STOPPED");
        var ok = assign(order, 1, "MC-CNC-02", "OP-04");
        assertThat(ok.status()).isEqualTo(200);
        var resources = send("GET", "/api/production/resources", null).body();
        assertThat(resources.at("/machines/4/availability").asString()).isEqualTo("AVAILABLE");
        assertThat(resources.at("/machines/3/availability").asString()).isEqualTo("STOPPED");
    }

    @Test
    void uncertainOrClosedReservationsBlockAssignmentWithoutCallingInventory() throws Exception {
        // UNKNOWN: the dependency is unavailable.
        var unknown = pf026();
        inventory.reserveFault = "unavailable";
        assertThat(reserve(unknown.get("id").asString()).body().get("status").asString()).isEqualTo("UNKNOWN");
        inventory.reserveFault = null;
        expectNotReserved(unknown);
        // PENDING: the first call is still in flight.
        var pending = pf026();
        inventory.reserveFault = "hold";
        inventory.entered = new CountDownLatch(1);
        inventory.resume = new CountDownLatch(1);
        try (var pool = Executors.newSingleThreadExecutor()) {
            var inFlight = pool.submit(() -> reserve(pending.get("id").asString()));
            assertThat(inventory.entered.await(5, TimeUnit.SECONDS)).isTrue();
            assertThat(jdbc.queryForObject("SELECT status FROM material_attempts WHERE work_order_id=?::uuid", String.class,
                    pending.get("id").asString())).isEqualTo("PENDING");
            expectNotReserved(pending);
            inventory.reserveFault = null;
            inventory.resume.countDown();
            assertThat(inFlight.get(10, TimeUnit.SECONDS).status()).isEqualTo(201);
        }
        // RELEASE_PENDING: the release is uncertain.
        String request = jdbc.queryForObject("SELECT id::text FROM material_attempts WHERE work_order_id=?::uuid", String.class, pending.get("id").asString());
        inventory.releaseFault = "unavailable";
        assertThat(release(pending.get("id").asString(), request).body().get("status").asString()).isEqualTo("RELEASE_PENDING");
        inventory.releaseFault = null;
        expectNotReserved(pending);
    }

    private void expectNotReserved(JsonNode order) throws Exception {
        int calls = inventory.calls.get();
        var before = dump();
        problem(assign(order, 1, "MC-SAW-01", "OP-02"), 409, "MATERIALS_NOT_RESERVED");
        assertThat(plan(order).body().get("materialsReserved").asBoolean()).isFalse();
        assertThat(inventory.calls.get()).isEqualTo(calls);
        assertThat(dump()).isEqualTo(before);
    }

    // ---------------------------------------------------------------- races of the dataset

    private List<Response> race(Callable<Response> first, Callable<Response> second) throws Exception {
        var start = new CyclicBarrier(2);
        try (var pool = Executors.newFixedThreadPool(2)) {
            Callable<Response> a = () -> { start.await(5, TimeUnit.SECONDS); return first.call(); };
            Callable<Response> b = () -> { start.await(5, TimeUnit.SECONDS); return second.call(); };
            var fa = pool.submit(a); var fb = pool.submit(b);
            return List.of(fa.get(20, TimeUnit.SECONDS), fb.get(20, TimeUnit.SECONDS));
        }
    }

    /** Different orders: both transactions pass every check, meet inside the transaction and then write. */
    private void barrierAfterChecks(CyclicBarrier barrier) {
        Mockito.doAnswer(invocation -> {
            var result = invocation.callRealMethod();
            barrier.await(5, TimeUnit.SECONDS);
            return result;
        }).when(store).operatorHolder(anyString());
    }

    @Test
    void machineAndOperatorRaces() throws Exception {
        for (var race : List.of(new String[] {"MC-CNC-01", "OP-02", "MC-CNC-01", "OP-04", "MACHINE_BUSY", "machine_id", "MC-CNC-01"},
                new String[] {"MC-SAW-01", "OP-05", "MC-CNC-01", "OP-05", "OPERATOR_BUSY", "operator_id", "OP-05"})) {
            for (int round = 0; round < 3; round++) {
                isolate();
                var a = pf026(); var b = pfDemo005();
                reserved(a.get("id").asString()); reserved(b.get("id").asString());
                // With the rows of the machines both transactions share the lock and meet; without them the second would wait for the first.
                jdbc.execute("INSERT INTO machine_states (machine_id, version) VALUES ('MC-CNC-01',0),('MC-SAW-01',0)");
                var barrier = new CyclicBarrier(2);
                barrierAfterChecks(barrier);
                var results = race(() -> assign(a, 1, race[0], race[1]), () -> assign(b, 1, race[2], race[3]));
                Mockito.reset(store);
                assertThat(results).extracting(Response::status).containsExactlyInAnyOrder(200, 409);
                var loser = results.get(0).status() == 409 ? 0 : 1;
                assertThat(results.get(loser).body().get("code").asString()).isEqualTo(race[4]);
                assertThat(jdbc.queryForObject("SELECT count(*) FROM work_plan_operations WHERE status='ASSIGNED' AND " + race[5] + "=?", Integer.class, race[6])).isEqualTo(1);
                var loserPlan = plan(loser == 0 ? a : b).body().at("/operations/0");
                assertThat(loserPlan.get("status").asString()).isEqualTo("UNASSIGNED");
                assertThat(loserPlan.get("version").asLong()).isZero();
                assertThat(rows(loser == 0 ? a : b)).isZero();
            }
        }
    }

    @Test
    void firstAssignmentRaceCreatesRowsOnce() throws Exception {
        for (int round = 0; round < 3; round++) {
            isolate();
            var order = pf026();
            reserved(order.get("id").asString());
            var results = race(() -> assign(order, 1, "MC-SAW-01", "OP-01"), () -> assign(order, 1, "MC-SAW-02", "OP-02"));
            assertThat(results).extracting(Response::status).containsExactly(200, 200);
            var op = plan(order).body().at("/operations/0");
            assertThat(op.get("version").asLong()).isEqualTo(2);
            assertThat(op.get("assignments").size()).isEqualTo(2);
            assertThat(rows(order)).isEqualTo(2);
            // The final assignment is the second of the serialization order.
            var last = op.get("assignments").get(1);
            assertThat(results).extracting(x -> x.body().get("version").asLong()).containsExactlyInAnyOrder(1L, 2L);
            assertThat(results.stream().filter(x -> x.body().get("version").asLong() == 2).findFirst().orElseThrow().body().at("/assignments/1")).isEqualTo(last);
        }
    }

    @Test
    void assignReleaseRaceHasOneWinner() throws Exception {
        var outcomes = new HashSet<String>();
        for (int round = 0; round < 4; round++) {
            isolate();
            var order = pf026();
            String request = reserved(order.get("id").asString());
            var results = race(() -> assign(order, 1, "MC-SAW-01", "OP-02"), () -> release(order.get("id").asString(), request));
            var assign = results.get(0); var release = results.get(1);
            String status = jdbc.queryForObject("SELECT status FROM material_attempts WHERE id=?::uuid", String.class, request);
            if (assign.status() == 200) {
                problem(release, 409, "RESERVATION_IN_USE");
                assertThat(status).isEqualTo("RESERVED");
                assertThat(inventory.available("MAT-DEMO-AL")).isEqualTo("10.000");
            } else {
                problem(assign, 409, "MATERIALS_NOT_RESERVED");
                assertThat(release.status()).isEqualTo(200);
                assertThat(release.body().get("status").asString()).isEqualTo("RELEASED");
                assertThat(rows(order)).isZero();
            }
            // Never an assigned operation with a released or releasing reservation.
            assertThat(jdbc.queryForObject("SELECT count(*) FROM work_plan_operations p JOIN material_attempts m ON m.work_order_id=p.work_order_id "
                    + "WHERE p.status='ASSIGNED' AND m.status IN ('RELEASED','RELEASE_PENDING')", Integer.class)).isZero();
            outcomes.add(assign.status() + "/" + release.status());
        }
        assertThat(outcomes).isSubsetOf("200/409", "409/200");
    }

    @Test
    void completionRaceSavesOneCompletion() throws Exception {
        var order = pf026();
        reserved(order.get("id").asString());
        assertThat(assign(order, 1, "MC-SAW-01", "OP-02").status()).isEqualTo(200);
        var results = race(() -> complete(order, 1), () -> complete(order, 1));
        assertThat(results).extracting(Response::status).containsExactly(200, 200);
        assertThat(results.get(0).body()).isEqualTo(results.get(1).body());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM work_plan_completions WHERE work_order_id=?::uuid", Integer.class, order.get("id").asString())).isEqualTo(1);
        var completion = results.get(0).body().get("completion");
        assertThat(jdbc.queryForObject("SELECT id::text FROM work_plan_completions WHERE work_order_id=?::uuid", String.class, order.get("id").asString()))
                .isEqualTo(completion.get("completionId").asString());
        assertThat(completion.get("completedAt").asString()).endsWith("Z");
        // Resources are free again.
        var resources = send("GET", "/api/production/resources", null).body();
        assertThat(resources.at("/machines/0/currentAssignment").isNull()).isTrue();
        assertThat(resources.at("/operators/1/currentAssignment").isNull()).isTrue();
    }

    // ---------------------------------------------------------------- consistent reads

    /** GET without the contract checks of send(): the caller inspects the body. */
    private Response read(String path) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + production()).GET().build();
        var r = CLIENT.send(request, HttpResponse.BodyHandlers.ofString());
        assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
        return new Response(200, mapper.readTree(r.body()), r.headers().firstValue("Content-Type").orElse(""));
    }

    /** Machines and operators must name the same assigned operations: each one holds exactly one of each. */
    private static List<String> resourceErrors(JsonNode resources) {
        var machines = new ArrayList<String>(); var operators = new ArrayList<String>();
        for (var m : resources.get("machines")) if (!m.get("currentAssignment").isNull()) machines.add(m.get("currentAssignment").toString());
        for (var o : resources.get("operators")) if (!o.get("currentAssignment").isNull()) operators.add(o.get("currentAssignment").toString());
        Collections.sort(machines); Collections.sort(operators);
        return machines.equals(operators) ? List.of() : List.of("machines " + machines + " operators " + operators);
    }

    /** A GET during which a write commits right before the selected statement of the read. */
    private JsonNode readAcrossCommit(String path, String fragment, int skip, Callable<Response> write) throws Exception {
        var written = new CompletableFuture<Response>();
        StatementPause.arm(fragment, skip, () -> {
            try { written.complete(write.call()); } catch (Exception e) { written.completeExceptionally(e); }
        });
        try {
            var body = read(path).body();
            assertThat(StatementPause.armed()).as("the read reached the paused statement").isFalse();
            assertThat(written.get(15, TimeUnit.SECONDS).status()).isEqualTo(200);
            return body;
        } finally {
            StatementPause.disarm();
        }
    }

    @Test
    void planAndResourcesAreReadFromOneSnapshot() throws Exception {
        var order = pf026();
        reserved(order.get("id").asString());
        String plan = ORDERS + "/" + order.get("id").asString() + "/work-plan";
        assertThat(assign(order, 1, "MC-SAW-01", "OP-02").status()).isEqualTo(200);

        // A reassignment commits after the plan rows and before the history.
        var body = readAcrossCommit(plan, "work_plan_assignments", 0, () -> assign(order, 1, "MC-SAW-02", "OP-02"));
        assertThat(semanticPlanErrors(body)).as(body.toString()).isEmpty();
        assertThat(body.at("/operations/0/version").asLong()).isEqualTo(1);
        // A completion commits after the history and before the completions.
        body = readAcrossCommit(plan, "work_plan_completions", 0, () -> complete(order, 1));
        assertThat(semanticPlanErrors(body)).as(body.toString()).isEmpty();
        assertThat(body.at("/operations/0/status").asString()).isEqualTo("ASSIGNED");
        assertThat(plan(order).body().at("/operations/0/status").asString()).isEqualTo("COMPLETED");

        // The resource list reads machine holders, then operator holders: a completion commits in between.
        assertThat(assign(order, 2, "MC-DRL-01", "OP-01").status()).isEqualTo(200);
        body = readAcrossCommit("/api/production/resources", "FROM work_plan_operations p JOIN work_orders w", 1, () -> complete(order, 2));
        assertThat(resourceErrors(body)).isEmpty();
        assertThat(body.toString()).contains("\"sequence\":2");
    }

    @Test
    void concurrentReadsDuringReassignmentsAndCompletionsAreCoherent() throws Exception {
        var order = pf026();
        reserved(order.get("id").asString());
        String plan = ORDERS + "/" + order.get("id").asString() + "/work-plan";
        assertThat(assign(order, 1, "MC-SAW-01", "OP-02").status()).isEqualTo(200);
        var done = new java.util.concurrent.atomic.AtomicBoolean();
        var reads = new java.util.concurrent.atomic.AtomicInteger();
        var incoherent = new ConcurrentLinkedQueue<String>();
        try (var pool = Executors.newFixedThreadPool(4)) {
            var readers = new ArrayList<Future<?>>();
            for (int i = 0; i < 4; i++) {
                boolean resources = i == 3;
                readers.add(pool.submit(() -> {
                    while (!done.get()) {
                        var body = read(resources ? "/api/production/resources" : plan).body();
                        var errors = resources ? resourceErrors(body) : semanticPlanErrors(body);
                        if (!errors.isEmpty()) incoherent.add(errors + " " + body);
                        reads.incrementAndGet();
                    }
                    return null;
                }));
            }
            try {
                for (int i = 0; i < 150; i++) assertThat(assign(order, 1, i % 2 == 0 ? "MC-SAW-02" : "MC-SAW-01", "OP-02").status()).isEqualTo(200);
                assertThat(complete(order, 1).status()).isEqualTo(200);
                for (int i = 0; i < 50; i++) assertThat(assign(order, 2, "MC-DRL-01", i % 2 == 0 ? "OP-01" : "OP-03").status()).isEqualTo(200);
                assertThat(complete(order, 2).status()).isEqualTo(200);
            } finally {
                done.set(true);
            }
            for (var reader : readers) reader.get(30, TimeUnit.SECONDS);
        }
        assertThat(reads.get()).isPositive();
        assertThat(incoherent).as(incoherent.size() + " incoherent responses out of " + reads.get()).isEmpty();
        var last = plan(order).body();
        assertThat(last.at("/operations/0/version").asLong()).isEqualTo(152);
        assertThat(last.at("/operations/1/version").asLong()).isEqualTo(51);
    }

    // ---------------------------------------------------------------- AC09-12 permissions

    @Test
    void permissionsOnTheFourRoutesPrecedeValidationAndExistence() throws Exception {
        var order = pf026();
        var absent = UUID.randomUUID();
        String viewer = token(claims().claim("realm_access", Map.of("roles", List.of("viewer"))), KEY);
        var routes = List.of(new String[] {"GET", "/api/production/resources", null},
                new String[] {"GET", ORDERS + "/" + absent + "/work-plan", null},
                new String[] {"PUT", ORDERS + "/" + absent + "/work-plan/operations/1/assignment", "{\"machineId\":\"MC-SAW-01\",\"operatorId\":\"OP-02\"}"},
                new String[] {"POST", ORDERS + "/" + absent + "/work-plan/operations/1/completion", "{}"});
        var invalid = new ArrayList<String>(Arrays.asList(null, "not-a-jwt"));
        invalid.addAll(List.of(token(claims(), key()), token(claims().issuer("https://wrong.invalid"), KEY),
                token(claims().audience("other-service"), KEY), token(claims().audience(List.of()), KEY),
                token(claims().expirationTime(Date.from(Instant.now().minusSeconds(120))), KEY),
                token(claims().notBeforeTime(Date.from(Instant.now().plusSeconds(120))), KEY)));
        var before = dump();
        for (var route : routes) {
            for (String jwt : invalid) assertThat(send(route[0], route[1], route[2], jwt, "application/json").status()).as(route[1]).isEqualTo(401);
            assertThat(send(route[0], route[1], route[2], viewer, "application/json").status()).as(route[1]).isEqualTo(403);
            if (route[2] != null) {
                assertThat(send(route[0], route[1].replace(absent.toString(), "bad"), "{", viewer, "text/plain").status()).isEqualTo(403);
                assertThat(send(route[0], route[1], route[2], null, "text/plain").status()).isEqualTo(401);
            }
        }
        // Unlisted methods stay denied.
        assertThat(send("DELETE", ORDERS + "/" + order.get("id").asString() + "/work-plan", null, production(), "application/json").status()).isEqualTo(403);
        assertThat(send("GET", assignment(order, 1), null, production(), "application/json").status()).isEqualTo(403);
        assertThat(dump()).isEqualTo(before);
        assertThatThrownBy(() -> planning.resources())
                .isInstanceOf(org.springframework.security.authentication.AuthenticationCredentialsNotFoundException.class);
    }

    private String challenge(String method, String path, String token, String media, String body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.header("Content-Type", media);
        request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        var r = CLIENT.send(request.build(), HttpResponse.BodyHandlers.ofString());
        return r.statusCode() + " " + r.headers().firstValue("WWW-Authenticate").orElse("");
    }

    /** The strict firewall rejects an encoded line feed, but JWT, role and Content-Type keep their precedence over the 400. */
    @Test
    void rejectedUrlsKeepTheContractPrecedence() throws Exception {
        var order = pf026();
        String id = order.get("id").asString();
        String viewer = token(claims().claim("realm_access", Map.of("roles", List.of("viewer"))), KEY);
        String expired = token(claims().expirationTime(Date.from(Instant.now().minusSeconds(120))), KEY);
        String body = "{\"machineId\":\"MC-SAW-01\",\"operatorId\":\"OP-02\"}";
        var before = dump();
        for (String[] route : List.of(new String[] {"GET", ORDERS + "/" + id + "%0A/work-plan", null},
                new String[] {"PUT", ORDERS + "/" + id + "%0A/work-plan/operations/1/assignment", body},
                new String[] {"POST", ORDERS + "/" + id + "%0A/work-plan/operations/1/completion", "{}"})) {
            String valid = route[1].replace("%0A", "");
            for (String jwt : Arrays.asList(null, "not-a-jwt", expired, token(claims(), key()))) {
                assertThat(send(route[0], route[1], route[2], jwt, "application/json").status()).as(route[1]).isEqualTo(401);
                // Same challenge as the corresponding valid URL.
                assertThat(challenge(route[0], route[1], jwt, "application/json", route[2]))
                        .isEqualTo(challenge(route[0], valid, jwt, "application/json", route[2]));
            }
            assertThat(send(route[0], route[1], route[2], viewer, "application/json").status()).as(route[1]).isEqualTo(403);
            assertThat(challenge(route[0], route[1], viewer, "application/json", route[2]))
                    .isEqualTo(challenge(route[0], valid, viewer, "application/json", route[2]));
            problem(send(route[0], route[1], route[2], production(), "application/json"), 400, "VALIDATION_ERROR");
            if (route[2] != null) {
                assertThat(send(route[0], route[1], "{", null, "text/plain").status()).isEqualTo(401);
                assertThat(send(route[0], route[1], "{", viewer, "text/plain").status()).isEqualTo(403);
                problem(send(route[0], route[1], "{", production(), "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE");
                problem(send(route[0], route[1], "{", production(), "application/xml"), 415, "UNSUPPORTED_MEDIA_TYPE");
                problem(send(route[0], route[1], "{", production(), "application/json"), 400, "VALIDATION_ERROR");
                problem(send(route[0], route[1], route[2], production(), "application/json;charset=UTF-8"), 400, "VALIDATION_ERROR");
            }
        }
        assertThat(dump()).isEqualTo(before);
        assertThat(rows(order)).isZero();
    }

    @Test
    @WithMockUser(roles = "viewer")
    void methodAuthorizationDeniesViewerBeforeLookup() {
        var id = UUID.randomUUID();
        for (org.assertj.core.api.ThrowableAssert.ThrowingCallable call : List.<org.assertj.core.api.ThrowableAssert.ThrowingCallable>of(
                () -> planning.resources(), () -> planning.plan(id), () -> planning.assign(id, 1, "MC-SAW-01", "OP-02"),
                () -> planning.complete(id, 1))) {
            assertThatThrownBy(call).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        }
    }

    // ---------------------------------------------------------------- AC09-14 validation and precedence

    @Test
    void validationErrorsAndPrecedence() throws Exception {
        var order = pf026();
        String id = order.get("id").asString();
        reserved(id);
        var before = dump();
        for (var c : data.get("validationCounterexamples")) {
            String schema = c.get("schema").asString();
            var value = c.get("value");
            switch (schema) {
                case "AssignmentCommand" -> problem(send("PUT", assignment(order, 1), mapper.writeValueAsString(value)), 400, "VALIDATION_ERROR");
                case "EmptyCommand" -> problem(send("POST", completion(order, 1), mapper.writeValueAsString(value)), 400, "VALIDATION_ERROR");
                case "OperationSequence" -> {
                    problem(send("PUT", ORDERS + "/" + id + "/work-plan/operations/" + (value.isString() ? value.asString() : value.toString()) + "/assignment",
                            "{\"machineId\":\"MC-SAW-01\",\"operatorId\":\"OP-02\"}"), 400, "VALIDATION_ERROR");
                    problem(send("POST", ORDERS + "/" + id + "/work-plan/operations/" + (value.isString() ? value.asString() : value.toString()) + "/completion", "{}"), 400, "VALIDATION_ERROR");
                }
                case "Uuid" -> {
                    String path = java.net.URLEncoder.encode(value.asString(), java.nio.charset.StandardCharsets.UTF_8);
                    problem(send("GET", ORDERS + "/" + path + "/work-plan", null), 400, "VALIDATION_ERROR");
                    problem(send("PUT", ORDERS + "/" + path + "/work-plan/operations/1/assignment", "{\"machineId\":\"MC-SAW-01\",\"operatorId\":\"OP-02\"}"), 400, "VALIDATION_ERROR");
                }
                default -> { }
            }
        }
        for (String body : List.of("", "{", "[]", "\"x\"", "{\"machineId\":\"MC-SAW-01\",\"operatorId\":\"OP-02\",}")) {
            problem(send("PUT", assignment(order, 1), body), 400, "VALIDATION_ERROR");
        }
        for (String body : List.of("", "[]", "{\"x\":1}")) problem(send("POST", completion(order, 1), body), 400, "VALIDATION_ERROR");
        for (String sequence : List.of("01", "+1", " 1", "1e0")) {
            problem(send("POST", ORDERS + "/" + id + "/work-plan/operations/" + java.net.URLEncoder.encode(sequence, java.nio.charset.StandardCharsets.UTF_8) + "/completion", "{}"), 400, "VALIDATION_ERROR");
        }
        // Content-Type before body and path parameters; existence after validation.
        problem(send("PUT", ORDERS + "/bad/work-plan/operations/0/assignment", "{", production(), "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE");
        problem(send("POST", completion(order, 1), "{}", production(), "application/xml"), 415, "UNSUPPORTED_MEDIA_TYPE");
        problem(send("PUT", ORDERS + "/" + UUID.randomUUID() + "/work-plan/operations/1/assignment", "{\"machineId\":\"MC-SAW-01\",\"operatorId\":\"OP-02\"}"), 404, "ORDER_NOT_FOUND");
        problem(send("POST", ORDERS + "/" + UUID.randomUUID() + "/work-plan/operations/1/completion", "{}"), 404, "ORDER_NOT_FOUND");
        problem(assign(order, 3, "MC-SAW-01", "OP-02"), 404, "OPERATION_NOT_FOUND");
        problem(complete(order, 2147483647), 404, "OPERATION_NOT_FOUND");
        // An unknown operation is reported before the references.
        problem(assign(order, 3, "MC-XXX-99", "OP-99"), 404, "OPERATION_NOT_FOUND");
        assertThat(dump()).isEqualTo(before);
        assertThat(rows(order)).isZero();
    }

    // ---------------------------------------------------------------- AC09-15 database failures

    @Test
    void heldOrderLockIsATechnicalErrorWithRollback() throws Exception {
        var order = pf026();
        reserved(order.get("id").asString());
        try (var c = DriverManager.getConnection(PlanningDatabase.url("production"), "production_app", "production-test-only")) {
            c.setAutoCommit(false);
            try (var s = c.prepareStatement("SELECT id FROM work_orders WHERE id=?::uuid FOR UPDATE")) {
                s.setString(1, order.get("id").asString()); s.executeQuery();
            }
            long start = System.nanoTime();
            problem(assign(order, 1, "MC-SAW-01", "OP-02"), 503, "DATABASE_UNAVAILABLE");
            assertThat((System.nanoTime() - start) / 1_000_000).isLessThan(5000);
            c.rollback();
        }
        assertThat(rows(order)).isZero();
        assertThat(assign(order, 1, "MC-SAW-01", "OP-02").status()).isEqualTo(200);
    }

    @Test
    void databaseOutageIsBoundedAndRecovers() throws Exception {
        var order = pf026();
        var docker = PlanningDatabase.POSTGRES.getDockerClient();
        docker.pauseContainerCmd(PlanningDatabase.POSTGRES.getContainerId()).exec();
        try {
            for (Callable<Response> call : List.<Callable<Response>>of(() -> send("GET", "/api/production/resources", null),
                    () -> plan(order), () -> assign(order, 1, "MC-SAW-01", "OP-02"))) {
                long start = System.nanoTime();
                problem(call.call(), 503, "DATABASE_UNAVAILABLE");
                assertThat((System.nanoTime() - start) / 1_000_000).as("budget dell'endpoint").isLessThan(10000);
            }
        } finally {
            docker.unpauseContainerCmd(PlanningDatabase.POSTGRES.getContainerId()).exec();
        }
        assertThat(plan(order).status()).isEqualTo(200);
    }

    // ---------------------------------------------------------------- JWT

    private static String production() throws Exception { return token(claims(), KEY); }

    private static JWTClaimsSet.Builder claims() {
        return new JWTClaimsSet.Builder().subject("test-user").issuer(ISSUER).audience("protoforge-production")
                .issueTime(Date.from(Instant.now().minusSeconds(5))).expirationTime(Date.from(Instant.now().plusSeconds(300)))
                .claim("realm_access", Map.of("roles", List.of("production")));
    }

    private static String token(JWTClaimsSet.Builder claims, RSAKey key) throws Exception {
        var jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID()).build(), claims.build());
        jwt.sign(new RSASSASigner(key));
        return jwt.serialize();
    }

    private static RSAKey key() {
        try { return new RSAKeyGenerator(2048).keyID("accepted").generate(); } catch (Exception e) { throw new IllegalStateException(e); }
    }

    private static HttpServer jwks() {
        try {
            var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/jwks", exchange -> {
                byte[] body = new JWKSet(KEY.toPublicJWK()).toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, body.length);
                try (var output = exchange.getResponseBody()) { output.write(body); }
            });
            server.start();
            return server;
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
}
