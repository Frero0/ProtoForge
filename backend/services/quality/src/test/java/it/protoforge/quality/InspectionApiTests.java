package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;

import it.protoforge.quality.application.ProductionFacts;
import it.protoforge.quality.domain.PieceIdentity;
import it.protoforge.quality.infrastructure.messaging.EventReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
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
 * TSK-10 over HTTP with the real JWT decoder and PostgreSQL: scenarios and races of the Quality dataset, permissions,
 * validation and failures. Every response is validated against the OpenAPI and the rules it cannot express.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class InspectionApiTests {
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static final String LOTS = "/api/quality/lots", ORDERS = "/api/quality/work-orders/";
    private static final ContractSchema CONTRACT = new ContractSchema(Events.read("contracts/quality/quality-inspections-v1.openapi.json"));
    private static final JsonNode DATA = Events.read("contracts/quality/quality-inspections-demo-data.json");
    private static final String ACCEPTED = "{\"outcome\":\"ACCEPTED\"}", REJECTED = "{\"outcome\":\"REJECTED\",\"defectCode\":\"SURFACE_DEFECT\"}";

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) { QualityDatabase.register(registry); Tokens.register(registry); }

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired ProductionFacts facts;
    @Autowired EventReader reader;

    @BeforeEach void isolate() { QualityDatabase.clear(jdbc); }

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
    private Response get(String path) throws Exception { return send("GET", path, null, Tokens.withRole("quality"), null); }
    private Response put(String path, String body) throws Exception { return send("PUT", path, body, Tokens.withRole("quality"), "application/json"); }
    private static String lot(UUID order) { return ORDERS + order + "/lot"; }
    private static String piece(UUID order, String piece) { return ORDERS + order + "/pieces/" + piece; }
    private static String inspection(UUID order, String piece, Object number) { return piece(order, piece) + "/inspections/" + number; }

    private static void conforms(String method, String path, Response r) {
        if (r.status() == 401 || r.status() == 403) return;
        String template = path.equals(LOTS) ? LOTS : path.endsWith("/lot") ? ORDERS + "{orderId}/lot"
                : ORDERS + "{orderId}/pieces/{pieceId}" + (path.contains("/inspections/") ? "/inspections/{inspectionNumber}" : "");
        String media = r.status() < 400 ? "application/json" : "application/problem+json";
        assertThat(r.media()).as(r.body() + "").startsWith(media);
        CONTRACT.validate(r.body(), CONTRACT.response(template, method.toLowerCase(), r.status(), media));
        if (r.status() >= 400) assertThat(r.body().toString()).doesNotContain("SQL", "jdbc", "Exception", "hibernate", "at it.");
        else assertThat(semanticErrors(r.body())).as(r.body().toString()).isEmpty();
    }
    private static void problem(Response r, int status, String code) {
        assertThat(r.status()).as(r.body() + "").isEqualTo(status);
        assertThat(r.body().get("code").asString()).isEqualTo(code);
    }

    // ---------------------------------------------------------------- rules the schemas cannot express

    private static int sum(JsonNode counts) { return counts.valueStream().mapToInt(JsonNode::asInt).sum(); }

    private static List<String> semanticErrors(JsonNode v) {
        var errors = new ArrayList<String>();
        if (v.has("lots")) {
            var seen = new HashSet<String>();
            JsonNode previous = null;
            for (var l : v.get("lots")) {
                if (sum(l.get("counts")) != l.get("quantity").asInt()) errors.add("counts");
                if (!seen.add(l.get("workOrderId").asString())) errors.add("duplicate");
                if (!l.get("lotUrl").asString().equals(ORDERS + l.get("workOrderId").asString() + "/lot")) errors.add("lotUrl");
                if (previous != null) {
                    int order = Instant.parse(previous.get("openedAt").asString()).compareTo(Instant.parse(l.get("openedAt").asString()));
                    if (order > 0 || order == 0 && previous.get("workOrderCode").asString().compareTo(l.get("workOrderCode").asString()) >= 0) errors.add("order");
                }
                previous = l;
            }
        } else if (v.has("pieces")) {
            String code = v.get("workOrderCode").asString(); int quantity = v.get("quantity").asInt();
            if (sum(v.get("counts")) != quantity) errors.add("counts");
            if (!v.get("firstPieceId").asString().equals(PieceIdentity.id(code, quantity, 1))
                    || !v.get("lastPieceId").asString().equals(PieceIdentity.id(code, quantity, quantity))) errors.add("interval");
            var byStatus = new HashMap<String, Integer>();
            int last = 0;
            for (var p : v.get("pieces")) {
                byStatus.merge(p.get("status").asString(), 1, Integer::sum);
                int number = PieceIdentity.number(code, quantity, p.get("pieceId").asString()).orElse(0);
                if (number <= last) errors.add("pieces");
                last = number;
            }
            if (byStatus.getOrDefault("ACCEPTED", 0) != v.at("/counts/accepted").asInt() || byStatus.getOrDefault("REJECTED", 0) != v.at("/counts/rejected").asInt()
                    || byStatus.getOrDefault("AWAITING_REINSPECTION", 0) != v.at("/counts/awaitingReinspection").asInt()) errors.add("counts by status");
        } else if (v.has("inspections")) {
            var history = v.get("inspections");
            for (int i = 0; i < history.size(); i++) if (history.get(i).get("inspectionNumber").asInt() != i + 1) errors.add("numbers");
            String status = v.get("status").asString();
            if (!history.isEmpty()) {
                String outcome = history.get(history.size() - 1).get("outcome").asString();
                if (!outcome.equals(status.equals("ACCEPTED") ? "ACCEPTED" : "REJECTED")) errors.add("status");
            }
            if (!v.get("nextInspectionNumber").isNull() && v.get("nextInspectionNumber").asInt() != history.size() + 1) errors.add("next");
        }
        return errors;
    }

    @Test
    void validatorAndSemanticChecksAcceptTheExamplesAndRejectTheCounterexamples() {
        for (var c : DATA.get("validationCounterexamples")) {
            assertThat(CONTRACT.errors(c.get("value"), CONTRACT.component(c.get("schema").asString()))).as(c.get("id").asString()).isNotEmpty();
        }
        for (var c : DATA.get("semanticCounterexamples")) assertThat(semanticErrors(c.get("value"))).as(c.get("id").asString()).isNotEmpty();
        for (String name : List.of("lotAllAccepted", "lotOpened", "lotWithRejection")) valid(name, "Lot");
        for (String name : List.of("openLots", "openLotsEmpty")) valid(name, "OpenLots");
        for (String name : List.of("pieceAccepted", "pieceAwaitingInspection", "pieceAwaitingReinspection", "pieceRejected")) valid(name, "Piece");
    }
    private static void valid(String example, String schema) {
        CONTRACT.validate(DATA.at("/examples/" + example), CONTRACT.component(schema));
        assertThat(semanticErrors(DATA.at("/examples/" + example))).as(example).isEmpty();
    }

    // ---------------------------------------------------------------- dataset scenarios

    private static UUID order(String alias) { return alias.equals("PF026") ? Events.PF026 : Events.PFD005; }
    private void openLot(String alias) {
        assertThat(facts.apply(reader.read(Events.bytes(Events.example(alias.equals("PF026") ? "drillCompleted" : "millCompleted"))))).hasToString("APPLIED");
    }
    private void reworkCompleted(UUID order, String code, String piece, int number) {
        assertThat(facts.apply(reader.read(Events.bytes(Events.rework(order, code, piece, number))))).hasToString("APPLIED");
    }
    private int outbox() { return jdbc.queryForObject("SELECT count(*) FROM outbox_events", Integer.class); }
    private List<Object> dump() {
        var all = new ArrayList<Object>();
        for (String t : List.of("lots", "pieces", "inspections", "completed_reworks", "outbox_events", "inbox_events")) all.add(jdbc.queryForList("SELECT * FROM " + t + " ORDER BY 1"));
        return all;
    }

    @ParameterizedTest
    @ValueSource(strings = {"open-lots-list", "inspection-before-lot", "inspection-idempotency-and-conflicts", "reinspection", "piece-identity"})
    void scenario(String id) throws Exception {
        var scenario = DATA.get("scenarios").valueStream().filter(s -> s.get("id").asString().equals(id)).findFirst().orElseThrow();
        if (scenario.get("setup").asString().contains("lotto aperto")) openLot("PFD005");
        for (var step : scenario.get("steps")) step(id, step);
    }

    private void step(String scenario, JsonNode step) throws Exception {
        String action = step.get("action").asString(), label = scenario + " passo " + step.get("n").asInt() + " " + action;
        String alias = step.path("order").asString(""); var order = order(alias);
        String code = Events.DATA.at("/aliases/" + alias + "/workOrderCode").asString("");
        var expect = step.path("expect");
        var before = dump(); int rows = outbox();
        Response r;
        switch (action) {
            case "openLot" -> { openLot(alias); return; }
            case "reworkCompleted" -> { reworkCompleted(order, code, step.get("pieceId").asString(), step.get("inspectionNumber").asInt()); return; }
            case "inspectRange" -> {
                for (int n = step.get("from").asInt(); n <= step.get("to").asInt(); n++) {
                    var one = put(inspection(order, PieceIdentity.id(code, 5, n), 1), step.get("body").toString());
                    assertThat(one.status()).as(label).isEqualTo(expect.get("http").asInt());
                    assertThat(one.body().get("status").asString()).isEqualTo(expect.get("status").asString());
                }
                assertThat(outbox() - rows).isEqualTo(expect.get("inspectionsAdded").asInt());
                return;
            }
            case "listLots" -> r = get(LOTS);
            case "getLot" -> r = get(lot(order));
            case "getPiece" -> r = get(piece(order, step.get("pieceId").asString()));
            case "inspect" -> r = put(inspection(order, step.get("pieceId").asString(), step.get("inspectionNumber").asInt()), step.get("body").toString());
            default -> throw new AssertionError(label);
        }
        var body = r.body();
        assertThat(r.status()).as(label + " " + body).isEqualTo(expect.get("http").asInt());
        for (String field : List.of("code", "status", "expectedInspectionNumber", "quantity", "firstPieceId", "lastPieceId", "counts", "nextInspectionNumber")) {
            if (expect.has(field)) assertThat(body.get(field)).as(label + " " + field).isEqualTo(expect.get(field));
        }
        if (expect.has("inspections")) assertThat(body.get("inspections").size()).as(label).isEqualTo(expect.get("inspections").asInt());
        if (expect.has("registeredPieces")) assertThat(body.get("pieces").size()).as(label).isEqualTo(expect.get("registeredPieces").asInt());
        if (expect.has("outboxRowsAdded")) assertThat(outbox() - rows).as(label).isEqualTo(expect.get("outboxRowsAdded").asInt());
        if (expect.has("lots")) {
            var expected = expect.get("lots").valueStream().map(l -> order(l.get("order").asString()) + " " + l.get("counts")).toList();
            assertThat(body.get("lots").valueStream().map(l -> l.get("workOrderId").asString() + " " + l.get("counts")).toList()).as(label).isEqualTo(expected);
        }
        if (!action.equals("inspect") || r.status() != 201) assertThat(dump()).as(label + " database invariato").isEqualTo(before);
    }

    @Test
    void openLotsAreOrderedByAgeThenByCode() throws Exception {
        String at = "2026-12-16T10:00:00Z";
        for (var row : List.of(List.of("PF-B", at), List.of("PF-A", at), List.of("PF-0", "2026-12-16T09:00:00.000001Z"), List.of("PF-10", at), List.of("PF-2", at))) {
            jdbc.update("INSERT INTO lots VALUES (?,?,3,?::timestamptz)", UUID.randomUUID(), row.get(0), row.get(1));
        }
        assertThat(get(LOTS).body().get("lots").valueStream().map(l -> l.get("workOrderCode").asString())).containsExactly("PF-0", "PF-10", "PF-2", "PF-A", "PF-B");
    }

    @Test
    void theLargestQuantityIsCountedWithoutListingPieces() throws Exception {
        var order = UUID.randomUUID();
        jdbc.update("INSERT INTO lots VALUES (?,'PF-MAX',2147483647,now())", order);
        assertThat(put(inspection(order, "PF-MAX-P2147483647", 1), ACCEPTED).status()).isEqualTo(201);
        var lot = get(lot(order)).body();
        assertThat(lot.at("/counts/awaitingInspection").asInt()).isEqualTo(2147483646);
        assertThat(lot.get("pieces").size()).isEqualTo(1);
    }

    // ---------------------------------------------------------------- event of the inspection

    @Test
    void everyInspectionSavesOneConformingEventWithoutNotes() throws Exception {
        var schema = new ContractSchema(Events.read("contracts/events/events-v1.asyncapi.json"));
        openLot("PFD005");
        String rejected = "{\"outcome\":\"REJECTED\",\"defectCode\":\"OTHER\",\"notes\":\"Segno superficiale è visibile\"}";
        var first = put(inspection(Events.PFD005, "PF-DEMO-005-P002", 1), rejected).body();
        reworkCompleted(Events.PFD005, "PF-DEMO-005", "PF-DEMO-005-P002", 1);
        var second = put(inspection(Events.PFD005, "PF-DEMO-005-P002", 2), ACCEPTED).body();
        assertThat(second.at("/inspections/0")).isEqualTo(first.at("/inspections/0"));
        var events = jdbc.queryForList("SELECT body FROM outbox_events ORDER BY id", String.class).stream().map(Events.MAPPER::readTree).toList();
        assertThat(events).hasSize(2);
        for (int i = 0; i < 2; i++) {
            var e = events.get(i); var recorded = second.get("inspections").get(i);
            schema.validate(e, schema.component("InspectionRecordedEvent"));
            assertThat(e.get("aggregateId").asString()).isEqualTo("PF-DEMO-005-P002").isEqualTo(e.at("/payload/pieceId").asString());
            assertThat(e.get("aggregateVersion").asInt()).isEqualTo(i + 1).isEqualTo(e.at("/payload/inspectionNumber").asInt());
            assertThat(e.get("occurredAt")).isEqualTo(e.at("/payload/inspectedAt")).isEqualTo(recorded.get("inspectedAt"));
            assertThat(e.get("correlationId").asString()).isEqualTo(Events.PFD005.toString());
            assertThat(e.at("/payload/inspectionId")).isEqualTo(recorded.get("inspectionId"));
            assertThat(e.toString()).doesNotContain("notes", "superficiale");
        }
    }

    @Test
    void anInspectionRollsBackWhenTheOutboxCannotBeWritten() throws Exception {
        openLot("PFD005");
        var before = dump();
        jdbc.execute("ALTER TABLE outbox_events ADD CONSTRAINT ck_test_refused CHECK (event_type = 'none') NOT VALID");
        try {
            problem(put(inspection(Events.PFD005, "PF-DEMO-005-P001", 1), ACCEPTED), 503, "DATABASE_UNAVAILABLE");
        } finally {
            jdbc.execute("ALTER TABLE outbox_events DROP CONSTRAINT ck_test_refused");
        }
        assertThat(dump()).isEqualTo(before);
        assertThat(put(inspection(Events.PFD005, "PF-DEMO-005-P001", 1), ACCEPTED).status()).isEqualTo(201);
    }

    // ---------------------------------------------------------------- races

    /**
     * Both requests are inside their transaction before either writes: a lock held on the lot's pieces by the test is
     * released only when PostgreSQL reports two waiting transactions.
     */
    private List<Response> race(Callable<Response> a, Callable<Response> b) throws Exception {
        try (var c = QualityDatabase.connect(); var pool = Executors.newFixedThreadPool(2)) {
            c.setAutoCommit(false);
            try (var s = c.createStatement()) { s.execute("LOCK TABLE pieces IN ACCESS EXCLUSIVE MODE"); }
            var fa = pool.submit(a); var fb = pool.submit(b);
            waiting(2);
            c.rollback();
            return List.of(fa.get(15, TimeUnit.SECONDS), fb.get(15, TimeUnit.SECONDS));
        }
    }
    private void waiting(int transactions) throws Exception {
        long end = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(900);
        while (jdbc.queryForObject("SELECT count(*) FROM pg_locks WHERE NOT granted AND relation = 'pieces'::regclass", Integer.class) < transactions) {
            assertThat(System.nanoTime()).as("le transazioni non si sono sovrapposte").isLessThan(end);
            Thread.sleep(5);
        }
    }

    @Test
    void firstInspectionRaceWithTheSameContent() throws Exception {
        for (int round = 0; round < 3; round++) {
            isolate(); openLot("PFD005");
            String path = inspection(Events.PFD005, "PF-DEMO-005-P001", 1);
            var results = race(() -> put(path, ACCEPTED), () -> put(path, ACCEPTED));
            assertThat(results).extracting(Response::status).containsExactlyInAnyOrder(201, 200);
            assertThat(results.get(0).body()).isEqualTo(results.get(1).body());
            assertSingleInspection();
        }
    }

    @Test
    void firstInspectionRaceWithDifferentContent() throws Exception {
        for (int round = 0; round < 3; round++) {
            isolate(); openLot("PFD005");
            String path = inspection(Events.PFD005, "PF-DEMO-005-P001", 1);
            var results = race(() -> put(path, ACCEPTED), () -> put(path, REJECTED));
            assertThat(results).extracting(Response::status).containsExactlyInAnyOrder(201, 409);
            int winner = results.get(0).status() == 201 ? 0 : 1;
            problem(results.get(1 - winner), 409, "INSPECTION_CONFLICT");
            assertThat(jdbc.queryForObject("SELECT outcome FROM inspections", String.class)).isEqualTo(winner == 0 ? "ACCEPTED" : "REJECTED");
            assertSingleInspection();
        }
    }
    private void assertSingleInspection() {
        for (String table : List.of("pieces", "inspections", "outbox_events")) {
            assertThat(jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class)).as(table).isEqualTo(1);
        }
    }

    // ---------------------------------------------------------------- permissions and validation

    @Test
    void permissionsPrecedeValidationAndExistence() throws Exception {
        openLot("PFD005");
        var absent = UUID.randomUUID();
        record Route(String method, String path, String body, int domain) {}
        var routes = List.of(new Route("GET", LOTS, null, 200), new Route("GET", lot(Events.PFD005), null, 200), new Route("GET", lot(absent), null, 404),
                new Route("GET", piece(absent, "PF-X-P001"), null, 404), new Route("GET", lot(absent).replace(absent.toString(), "x"), null, 400),
                new Route("PUT", inspection(absent, "PF-X-P001", 1), ACCEPTED, 409), new Route("PUT", inspection(absent, "x", 0), "{", 400));
        var before = dump();
        for (var r : routes) {
            for (String token : Arrays.asList(null, "not-a-jwt", Tokens.expired(), Tokens.forAudience("protoforge-production"), Tokens.signedByAnother())) {
                assertThat(send(r.method(), r.path(), r.body(), token, "application/json").status()).as(r + "").isEqualTo(401);
            }
            for (String role : List.of("production", "viewer", "inventory")) {
                assertThat(send(r.method(), r.path(), r.body(), Tokens.withRole(role), "text/plain").status()).as(r + " " + role).isEqualTo(403);
            }
            assertThat(send(r.method(), r.path(), r.body(), Tokens.withRole("quality"), "application/json").status()).as(r + "").isEqualTo(r.domain());
        }
        assertThat(dump()).isEqualTo(before);
        // Anything outside the contract is denied, whatever the role.
        assertThat(send("DELETE", LOTS, null, Tokens.withRole("quality"), null).status()).isEqualTo(403);
        assertThat(CLIENT.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/health")).build(), HttpResponse.BodyHandlers.ofString()).body()).isEqualTo("{\"status\":\"UP\"}");
    }

    @Test
    void validationAndPrecedence() throws Exception {
        openLot("PFD005");
        String path = inspection(Events.PFD005, "PF-DEMO-005-P001", 1), quality = Tokens.withRole("quality");
        var before = dump();
        for (var c : DATA.get("validationCounterexamples")) {
            if (c.get("schema").asString().equals("InspectionCommand")) problem(put(path, c.get("value").toString()), 400, "VALIDATION_ERROR");
        }
        for (String body : List.of("", "{", "null", "[]", "\"ACCEPTED\"", "{\"outcome\":null}", "{\"outcome\":1}", "{\"outcome\":\"ACCEPTED\",\"notes\":null}",
                "{\"outcome\":\"ACCEPTED\",\"notes\":\"\\u0000\"}", "{\"outcome\":\"ACCEPTED\",\"notes\":\"\\ud800\"}", "{\"outcome\":\"ACCEPTED\"} x")) {
            problem(put(path, body), 400, "VALIDATION_ERROR");
        }
        for (String number : List.of("0", "01", "-1", "1.0", "1e0", "2147483648", "99999999999", "uno")) {
            problem(put(inspection(Events.PFD005, "PF-DEMO-005-P001", number), ACCEPTED), 400, "VALIDATION_ERROR");
        }
        for (String piece : List.of("PF-DEMO-005-P01", "pf-demo-005-p001", "PF-DEMO-005", "PF-DEMO-005-P00000000001")) {
            problem(put(inspection(Events.PFD005, piece, 1), ACCEPTED), 400, "VALIDATION_ERROR");
            problem(get(piece(Events.PFD005, piece)), 400, "VALIDATION_ERROR");
        }
        for (String order : List.of("1", Events.PFD005 + "0", Events.PFD005.toString().replace("-", ""))) problem(get(ORDERS + order + "/lot"), 400, "VALIDATION_ERROR");
        // 415 before 400, also for a URL refused by the firewall; 401 and 403 before both.
        problem(send("PUT", inspection(Events.PFD005, "x", 0), "{", quality, "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE");
        String refused = inspection(Events.PFD005, "PF-DEMO-005-P001%0A", 1);
        problem(send("PUT", refused, ACCEPTED, quality, "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE");
        problem(put(refused, ACCEPTED), 400, "VALIDATION_ERROR");
        assertThat(send("PUT", refused, ACCEPTED, null, "text/plain").status()).isEqualTo(401);
        assertThat(send("PUT", refused, ACCEPTED, Tokens.withRole("production"), "text/plain").status()).isEqualTo(403);
        // 400 before the state of the order.
        problem(put(inspection(UUID.randomUUID(), "PF-DEMO-005-P001", 1), "{}"), 400, "VALIDATION_ERROR");
        assertThat(dump()).isEqualTo(before);
        // Length in characters, not in UTF-16 units; an uppercase UUID is the same order.
        assertThat(put(inspection(Events.PFD005, "PF-DEMO-005-P001", 1).replace(Events.PFD005.toString(), Events.PFD005.toString().toUpperCase()),
                "{\"outcome\":\"ACCEPTED\",\"notes\":\"" + "😀".repeat(500) + "\"}").status()).isEqualTo(201);
        problem(put(inspection(Events.PFD005, "PF-DEMO-005-P002", 1), "{\"outcome\":\"ACCEPTED\",\"notes\":\"" + "😀".repeat(501) + "\"}"), 400, "VALIDATION_ERROR");
    }

    // ---------------------------------------------------------------- database failures

    @Test
    void aHeldLockIsATechnicalErrorWithRollback() throws Exception {
        openLot("PFD005");
        String path = inspection(Events.PFD005, "PF-DEMO-005-P001", 1);
        try (var c = QualityDatabase.connect()) {
            c.setAutoCommit(false);
            // Another transaction is recording the first inspection of the same piece and does not finish.
            try (var s = c.createStatement()) { s.execute("INSERT INTO pieces VALUES ('PF-DEMO-005-P001','" + Events.PFD005 + "',1,'AWAITING_INSPECTION',0)"); }
            long start = System.nanoTime();
            problem(put(path, ACCEPTED), 503, "DATABASE_UNAVAILABLE");
            assertThat(Duration.ofNanos(System.nanoTime() - start)).isBetween(Duration.ofMillis(900), Duration.ofSeconds(3));
            c.rollback();
        }
        assertThat(outbox()).isZero();
        assertThat(put(path, ACCEPTED).status()).isEqualTo(201);
    }

    @Test
    void aDatabaseOutageIsBoundedAndRecovers() throws Exception {
        openLot("PFD005");
        QualityDatabase.pause();
        try {
            for (Callable<Response> call : List.<Callable<Response>>of(() -> get(LOTS), () -> get(lot(Events.PFD005)),
                    () -> put(inspection(Events.PFD005, "PF-DEMO-005-P001", 1), ACCEPTED))) {
                long start = System.nanoTime();
                problem(call.call(), 503, "DATABASE_UNAVAILABLE");
                assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(10));
            }
        } finally {
            QualityDatabase.unpause();
        }
        assertThat(get(lot(Events.PFD005)).status()).isEqualTo(200);
    }
}
