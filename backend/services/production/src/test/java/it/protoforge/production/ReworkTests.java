package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;

import it.protoforge.production.application.QualityFacts;
import it.protoforge.production.infrastructure.messaging.EventReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;

/**
 * TSK-10, outcomes and reworks over HTTP with the real JWT decoder and PostgreSQL: scenarios and races of the rework
 * dataset, permissions, validation and failures. Every response is validated against the OpenAPI and its other rules.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ReworkTests {
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static final String ORDERS = "/api/production/work-orders/", P001 = "PF-DEMO-005-P001";
    private static final ContractSchema CONTRACT = new ContractSchema(Events.read("contracts/rework/rework-v1.openapi.json"));
    private static final JsonNode DATA = Events.read("contracts/rework/rework-demo-data.json");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> PlanningDatabase.url("production"));
        registry.add("spring.datasource.username", () -> "production_app");
        registry.add("spring.datasource.password", () -> "production-test-only");
        Tokens.register(registry);
    }

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired QualityFacts facts;
    @Autowired EventReader reader;

    @BeforeEach void isolate() { Events.isolate(jdbc); }

    // ---------------------------------------------------------------- HTTP

    record Response(int status, JsonNode body, String media) {}

    private Response send(String method, String path, String body, String token, String media) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null && media != null) request.header("Content-Type", media);
        request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        var r = CLIENT.send(request.build(), HttpResponse.BodyHandlers.ofString());
        var response = new Response(r.statusCode(), r.body().isEmpty() ? null : Events.MAPPER.readTree(r.body()), r.headers().firstValue("Content-Type").orElse(""));
        conforms(method, path, response);
        return response;
    }
    private static String token() { return Tokens.withRole("production"); }
    private Response quality(UUID order) throws Exception { return send("GET", ORDERS + order + "/quality", null, token(), null); }
    private Response request(UUID order, String piece, Object number) throws Exception { return send("PUT", rework(order, piece, number), "{}", token(), "application/json"); }
    private Response complete(UUID order, String piece, Object number) throws Exception { return send("POST", rework(order, piece, number) + "/completion", "{}", token(), "application/json"); }
    private static String rework(UUID order, String piece, Object number) { return ORDERS + order + "/pieces/" + piece + "/reworks/" + number; }

    private static void conforms(String method, String path, Response r) {
        if (r.status() == 401 || r.status() == 403 || !path.matches(".*/(quality|reworks/.*)")) return;
        String template = path.endsWith("/quality") ? ORDERS + "{orderId}/quality"
                : ORDERS + "{orderId}/pieces/{pieceId}/reworks/{inspectionNumber}" + (path.endsWith("/completion") ? "/completion" : "");
        String media = r.status() < 400 ? "application/json" : "application/problem+json";
        assertThat(r.media()).as(r.body() + "").startsWith(media);
        CONTRACT.validate(r.body(), CONTRACT.response(template, method.toLowerCase(), r.status(), media));
        if (r.status() >= 400) assertThat(r.body().toString()).doesNotContain("SQL", "jdbc", "Exception", "hibernate", "at it.");
        else assertThat(semanticErrors(r.body())).as(r.body().toString()).isEmpty();
    }
    private static void problem(Response r, int status, String code) {
        assertThat(r.status()).as(r.body() + "").isEqualTo(status);
        assertThat(r.body().get("code").asString()).isEqualTo(code);
        assertThat(r.body().get("title")).isEqualTo(DATA.at("/examples/problems/" + code + "/title"));
    }

    // ---------------------------------------------------------------- rules the schemas cannot express

    private static List<String> semanticErrors(JsonNode v) {
        var errors = new ArrayList<String>();
        if (!v.has("pieces")) { pieceErrors(v, errors); return errors; }
        var counts = v.get("counts");
        int quantity = v.get("quantity").asInt();
        if (counts.valueStream().mapToInt(JsonNode::asInt).sum() != quantity) errors.add("sum");
        if (v.get("closable").asBoolean() != (counts.get("accepted").asInt() == quantity)) errors.add("closable");
        var byStatus = new HashMap<String, Integer>();
        String previous = "";
        for (var p : v.get("pieces")) {
            byStatus.merge(p.get("status").asString(), 1, Integer::sum);
            if (p.get("pieceId").asString().compareTo(previous) <= 0) errors.add("pieces"); // same length: the order is the one of the numbers
            previous = p.get("pieceId").asString();
            pieceErrors(p, errors);
        }
        for (var s : Map.of("ACCEPTED", "accepted", "REJECTED", "rejected", "IN_REWORK", "inRework", "AWAITING_REINSPECTION", "awaitingReinspection").entrySet()) {
            if (byStatus.getOrDefault(s.getKey(), 0) != counts.get(s.getValue()).asInt()) errors.add("counts");
        }
        return errors;
    }
    private static void pieceErrors(JsonNode p, List<String> errors) {
        int last = p.get("inspectionNumber").asInt(), previous = 0;
        String lastRework = null;
        for (var r : p.get("reworks")) {
            int n = r.get("inspectionNumber").asInt();
            if (n <= previous || n > last) errors.add("reworks");
            previous = n;
            if (n == last) lastRework = r.get("status").asString();
        }
        String expected = p.get("outcome").asString().equals("ACCEPTED") ? "ACCEPTED" : lastRework == null ? "REJECTED" : lastRework.equals("COMPLETED") ? "AWAITING_REINSPECTION" : "IN_REWORK";
        if (!expected.equals(p.get("status").asString())) errors.add("status");
    }

    @Test
    void validatorAndSemanticChecksAcceptTheExamplesAndRejectTheCounterexamples() {
        for (var c : DATA.get("validationCounterexamples")) {
            assertThat(CONTRACT.errors(c.get("value"), CONTRACT.component(c.get("schema").asString()))).as(c.get("id").asString()).isNotEmpty();
        }
        for (var c : DATA.get("semanticCounterexamples")) assertThat(semanticErrors(c.get("value"))).as(c.get("id").asString()).isNotEmpty();
        for (String name : List.of("pieceAccepted", "pieceInRework", "pieceRejected", "pieceReworked", "qualityClosable", "qualityNoOutcome", "qualityWithRejection")) {
            CONTRACT.validate(DATA.at("/examples/" + name), CONTRACT.component(name.startsWith("piece") ? "PieceOutcome" : "WorkOrderQuality"));
            assertThat(semanticErrors(DATA.at("/examples/" + name))).as(name).isEmpty();
        }
    }

    // ---------------------------------------------------------------- dataset scenarios

    private void outcome(String piece, int number, String defect) {
        assertThat(facts.apply(reader.read(Events.bytes(Events.inspection(Events.PFD005, "PF-DEMO-005", piece, number, defect))))).hasToString("APPLIED");
    }
    private int outbox() { return jdbc.queryForObject("SELECT count(*) FROM outbox_events", Integer.class); }
    private List<Object> dump() {
        var all = new ArrayList<Object>();
        for (String t : List.of("inspected_pieces", "inspection_outcomes", "piece_reworks", "outbox_events", "inbox_events", "work_orders")) all.add(jdbc.queryForList("SELECT * FROM " + t + " ORDER BY 1"));
        return all;
    }

    @ParameterizedTest
    @ValueSource(strings = {"rework-decision-and-completion", "closable-counts-pieces", "unknown-order-and-piece"})
    void scenario(String id) throws Exception {
        var scenario = DATA.get("scenarios").valueStream().filter(s -> s.get("id").asString().equals(id)).findFirst().orElseThrow();
        for (var step : scenario.get("steps")) {
            String action = step.get("action").asString(), label = id + " passo " + step.get("n").asInt() + " " + action;
            var order = step.get("order").asString().equals("PFD005") ? Events.PFD005 : UUID.randomUUID();
            String piece = step.path("pieceId").asString(""); int number = step.path("inspectionNumber").asInt(0);
            var expect = step.path("expect");
            var before = dump(); int rows = outbox();
            if (action.equals("outcomeReceived")) { outcome(piece, number, step.path("defectCode").asString(null)); continue; }
            var r = switch (action) {
                case "getQuality" -> quality(order);
                case "requestRework" -> request(order, piece, number);
                case "completeRework" -> complete(order, piece, number);
                case "getWorkOrder" -> send("GET", ORDERS + order, null, token(), null);
                default -> throw new AssertionError(label);
            };
            assertThat(r.status()).as(label + " " + r.body()).isEqualTo(expect.get("http").asInt());
            for (String field : List.of("code", "status", "closable", "counts")) if (expect.has(field)) assertThat(r.body().get(field)).as(label + " " + field).isEqualTo(expect.get(field));
            if (expect.has("workOrderStatus")) assertThat(r.body().get("status")).as(label).isEqualTo(expect.get("workOrderStatus"));
            if (expect.has("outboxRowsAdded")) assertThat(outbox() - rows).as(label).isEqualTo(expect.get("outboxRowsAdded").asInt());
            if (action.startsWith("get") || r.status() >= 400) assertThat(dump()).as(label + " database invariato").isEqualTo(before);
        }
    }

    @Test
    void eachRejectionNeedsItsOwnDecision() throws Exception {
        outcome(P001, 1, "OTHER");
        request(Events.PFD005, P001, 1); complete(Events.PFD005, P001, 1);
        outcome(P001, 2, "SURFACE_DEFECT");
        assertThat(quality(Events.PFD005).body().at("/pieces/0/status").asString()).isEqualTo("REJECTED");
        problem(complete(Events.PFD005, P001, 2), 409, "REWORK_NOT_REQUESTED");
        // Repeating the old commands shows the current piece and changes nothing.
        var before = dump();
        assertThat(complete(Events.PFD005, P001, 1).body().get("status").asString()).isEqualTo("REJECTED");
        assertThat(request(Events.PFD005, P001, 1).status()).isEqualTo(200);
        assertThat(dump()).isEqualTo(before);
        assertThat(request(Events.PFD005, P001, 2).status()).isEqualTo(201);
        var done = complete(Events.PFD005, P001, 2).body();
        assertThat(done.get("reworks").size()).isEqualTo(2);
        assertThat(jdbc.queryForList("SELECT aggregate_version FROM outbox_events ORDER BY id", Long.class)).containsExactly(1L, 2L);
        outcome(P001, 3, null);
        assertThat(quality(Events.PFD005).body().at("/counts/accepted").asInt()).isEqualTo(1);
    }

    @Test
    void aCompletionRollsBackWhenTheOutboxCannotBeWritten() throws Exception {
        outcome(P001, 1, "OTHER");
        request(Events.PFD005, P001, 1);
        var before = dump();
        jdbc.execute("ALTER TABLE outbox_events ADD CONSTRAINT ck_test_refused CHECK (event_type = 'none') NOT VALID");
        try {
            problem(complete(Events.PFD005, P001, 1), 503, "DATABASE_UNAVAILABLE");
        } finally {
            jdbc.execute("ALTER TABLE outbox_events DROP CONSTRAINT ck_test_refused");
        }
        assertThat(dump()).isEqualTo(before);
        assertThat(complete(Events.PFD005, P001, 1).status()).isEqualTo(200);
        assertThat(outbox()).isEqualTo(1);
    }

    // ---------------------------------------------------------------- races

    /** Both requests are inside their transaction, waiting for the piece held by the test, before either proceeds. */
    private <T> List<T> race(Callable<T> a, Callable<T> b) throws Exception {
        try (var c = PlanningDatabase.app("production"); var pool = Executors.newFixedThreadPool(2)) {
            c.setAutoCommit(false);
            try (var s = c.createStatement()) { s.execute("LOCK TABLE inspected_pieces IN ACCESS EXCLUSIVE MODE"); }
            var fa = pool.submit(a); var fb = pool.submit(b);
            long end = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(900);
            while (jdbc.queryForObject("SELECT count(*) FROM pg_locks WHERE NOT granted AND relation = 'inspected_pieces'::regclass", Integer.class) < 2) {
                assertThat(System.nanoTime()).as("le transazioni non si sono sovrapposte").isLessThan(end);
                Thread.sleep(5);
            }
            c.rollback();
            return List.of(fa.get(15, TimeUnit.SECONDS), fb.get(15, TimeUnit.SECONDS));
        }
    }

    @Test
    void decisionAndCompletionRacesHaveOneEffect() throws Exception {
        for (int round = 0; round < 3; round++) {
            isolate();
            outcome(P001, 1, "OTHER");
            var decisions = race(() -> request(Events.PFD005, P001, 1), () -> request(Events.PFD005, P001, 1));
            assertThat(decisions).extracting(Response::status).containsExactlyInAnyOrder(201, 200);
            assertThat(decisions.get(0).body()).isEqualTo(decisions.get(1).body());
            var completions = race(() -> complete(Events.PFD005, P001, 1), () -> complete(Events.PFD005, P001, 1));
            assertThat(completions).extracting(Response::status).containsExactly(200, 200);
            assertThat(completions.get(0).body()).isEqualTo(completions.get(1).body());
            assertThat(jdbc.queryForObject("SELECT count(*) FROM piece_reworks", Integer.class)).isEqualTo(1);
            assertThat(outbox()).isEqualTo(1);
        }
    }

    /** The decision and the arrival of the outcome it depends on: either order is valid, never an error. */
    @Test
    void decisionAndOutcomeRace() throws Exception {
        for (int round = 0; round < 3; round++) {
            isolate();
            var results = race(() -> request(Events.PFD005, P001, 1).status(), () -> { outcome(P001, 1, "OTHER"); return 0; });
            assertThat(results.getFirst()).isIn(201, 409);
            assertThat(request(Events.PFD005, P001, 1).status()).isEqualTo(results.getFirst() == 201 ? 200 : 201);
        }
    }

    // ---------------------------------------------------------------- permissions, validation, failures

    @Test
    void permissionsPrecedeValidationAndExistence() throws Exception {
        var absent = UUID.randomUUID();
        record Route(String method, String path, String body, int domain) {}
        var routes = List.of(new Route("GET", ORDERS + Events.PFD005 + "/quality", null, 200), new Route("GET", ORDERS + absent + "/quality", null, 404),
                new Route("GET", ORDERS + "x/quality", null, 400), new Route("PUT", rework(Events.PFD005, P001, 1), "{}", 409),
                new Route("PUT", rework(absent, P001, 1), "{}", 404), new Route("PUT", rework(absent, "x", 0), "{", 400),
                new Route("POST", rework(Events.PFD005, P001, 1) + "/completion", "{}", 409), new Route("POST", rework(absent, "x", 0) + "/completion", "{", 400));
        var before = dump();
        for (var r : routes) {
            for (String token : Arrays.asList(null, "not-a-jwt", Tokens.expired(), Tokens.forAudience("protoforge-quality"), Tokens.signedByAnother())) {
                assertThat(send(r.method(), r.path(), r.body(), token, "application/json").status()).as(r + "").isEqualTo(401);
            }
            for (String role : List.of("quality", "viewer")) assertThat(send(r.method(), r.path(), r.body(), Tokens.withRole(role), "text/plain").status()).as(r + " " + role).isEqualTo(403);
            assertThat(send(r.method(), r.path(), r.body(), token(), "application/json").status()).as(r + "").isEqualTo(r.domain());
        }
        assertThat(dump()).isEqualTo(before);
    }

    @Test
    void validationAndPrecedence() throws Exception {
        outcome(P001, 1, "OTHER");
        var before = dump();
        for (String suffix : List.of("", "/completion")) {
            String method = suffix.isEmpty() ? "PUT" : "POST", path = rework(Events.PFD005, P001, 1) + suffix;
            for (String body : List.of("", "{", "null", "[]", "\"\"", "{\"a\":1}", "{} {}")) problem(send(method, path, body, token(), "application/json"), 400, "VALIDATION_ERROR");
            for (String number : List.of("0", "01", "-1", "1.0", "2147483648", "uno")) problem(send(method, rework(Events.PFD005, P001, number) + suffix, "{}", token(), "application/json"), 400, "VALIDATION_ERROR");
            for (String piece : List.of("PF-DEMO-005-P1", "pf-demo-005-p001", "PF-DEMO-005")) problem(send(method, rework(Events.PFD005, piece, 1) + suffix, "{}", token(), "application/json"), 400, "VALIDATION_ERROR");
            problem(send(method, rework(Events.PFD005, "x", 0) + suffix, "{", token(), "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE");
            String refused = rework(Events.PFD005, P001 + "%0A", 1) + suffix;
            problem(send(method, refused, "{}", token(), "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE");
            problem(send(method, refused, "{}", token(), "application/json"), 400, "VALIDATION_ERROR");
            assertThat(send(method, refused, "{}", Tokens.withRole("quality"), "text/plain").status()).isEqualTo(403);
            // 400 before the existence of the order, the order before the piece.
            problem(send(method, rework(UUID.randomUUID(), P001, 1) + suffix, "[]", token(), "application/json"), 400, "VALIDATION_ERROR");
            problem(send(method, rework(UUID.randomUUID(), "PF-X-P001", 1) + suffix, "{}", token(), "application/json"), 404, "ORDER_NOT_FOUND");
            problem(send(method, rework(Events.PFD005, "PF-DEMO-005-P0001", 1) + suffix, "{}", token(), "application/json"), 404, "PIECE_NOT_FOUND");
        }
        assertThat(dump()).isEqualTo(before);
    }

    @Test
    void aHeldLockAndAnOutageAreTechnicalErrorsWithRollback() throws Exception {
        outcome(P001, 1, "OTHER");
        try (var c = PlanningDatabase.app("production")) {
            c.setAutoCommit(false);
            try (var s = c.createStatement()) { s.execute("SELECT 1 FROM inspected_pieces WHERE piece_id='" + P001 + "' FOR UPDATE"); }
            long start = System.nanoTime();
            problem(request(Events.PFD005, P001, 1), 503, "DATABASE_UNAVAILABLE");
            assertThat(Duration.ofNanos(System.nanoTime() - start)).isBetween(Duration.ofMillis(900), Duration.ofSeconds(3));
            assertThat(quality(Events.PFD005).status()).as("la lettura non attende il lock").isEqualTo(200);
            c.rollback();
        }
        var docker = PlanningDatabase.POSTGRES.getDockerClient(); String container = PlanningDatabase.POSTGRES.getContainerId();
        docker.pauseContainerCmd(container).exec();
        try {
            problem(quality(Events.PFD005), 503, "DATABASE_UNAVAILABLE");
            problem(request(Events.PFD005, P001, 1), 503, "DATABASE_UNAVAILABLE");
        } finally {
            docker.unpauseContainerCmd(container).exec();
        }
        assertThat(request(Events.PFD005, P001, 1).status()).isEqualTo(201);
    }
}
