package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;

import com.zaxxer.hikari.HikariDataSource;
import io.grpc.Status;
import it.protoforge.quality.application.InspectionReports;
import it.protoforge.quality.application.ProductionFacts;
import it.protoforge.quality.application.QualityStore;
import it.protoforge.quality.application.ReportPrinter;
import it.protoforge.quality.application.ReportPrinter.ReportData;
import it.protoforge.quality.domain.PieceIdentity;
import it.protoforge.quality.infrastructure.messaging.EventReader;
import jakarta.persistence.EntityManagerFactory;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.JsonNode;

/**
 * Second stage of TSK-18 over HTTP: finished lots and data of the report, with the real JWT decoder, PostgreSQL and a
 * Production on a real port. The PDF is the only part that does not exist yet: a test that needs one says so.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ExtendWith(OutputCaptureExtension.class)
class InspectionReportApiTests {
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static final String FINISHED = "/api/quality/finished-lots", OPEN = "/api/quality/lots", ORDERS = "/api/quality/work-orders/";
    private static final ContractSchema CONTRACT = new ContractSchema(Events.read("contracts/inspection-report/inspection-report-v1.openapi.json"));
    private static final JsonNode DATA = Events.read("contracts/inspection-report/inspection-report-demo-data.json");
    private static final byte[] PDF = "%PDF-1.7 di prova".getBytes(StandardCharsets.US_ASCII);
    private static final String BOTH = "application/pdf, application/problem+json";
    /** A specification for the orders made by the tests, which the dataset does not know. */
    private static final TrialProduction.Behaviour ANY_ORDER = (request, observer) -> TrialProduction.answer(TrialProduction.message(Events.MAPPER.valueToTree(
            Map.of("workOrderId", request.getWorkOrderId(), "specificationId", "SPEC", "specificationRevision", 1, "title", "Titolo", "materialCode", "MAT",
                    "tolerances", "±0,1 mm")))).accept(request, observer);
    private static TrialProduction production;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) throws IOException {
        QualityDatabase.register(registry); Tokens.register(registry);
        production = new TrialProduction();
        registry.add("spring.grpc.client.channel.production.target", () -> "static://127.0.0.1:" + production.port());
    }
    @AfterAll static void stop() throws InterruptedException { production.close(); }

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired ProductionFacts facts;
    @Autowired EventReader reader;
    @Autowired HikariDataSource pool;
    @Autowired EntityManagerFactory persistence;
    @Autowired InspectionReports reports;
    @MockitoSpyBean ReportPrinter printer;
    @MockitoSpyBean QualityStore store;
    /** What the printer received, in order. */
    private final List<ReportData> printed = new CopyOnWriteArrayList<>();

    @BeforeEach
    void isolate() {
        QualityTables.clear(jdbc);
        production.calls.clear();
        production.behaviour = TrialProduction.ANSWERS;
        // The provisional printer, watched: it refuses as in the service.
        doAnswer(call -> { printed.add(call.getArgument(0)); return call.callRealMethod(); }).when(printer).print(any());
    }
    /** A printer that succeeds, as the third stage will have. */
    private void printing() { doAnswer(call -> { printed.add(call.getArgument(0)); return PDF; }).when(printer).print(any()); }
    private void calls(int toProduction, int toPrinter) {
        assertThat(production.calls).as("chiamate a Produzione").hasSize(toProduction);
        assertThat(printed).as("chiamate per il PDF").hasSize(toPrinter);
    }

    // ---------------------------------------------------------------- HTTP

    private HttpRequest request(String path, String token, String accept) {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (accept != null) request.header("Accept", accept);
        return request.build();
    }
    private HttpResponse<String> get(String path, String token) throws Exception {
        var r = CLIENT.send(request(path, token, path.equals(FINISHED) ? null : BOTH), HttpResponse.BodyHandlers.ofString());
        conforms(path, r);
        return r;
    }
    private HttpResponse<String> get(String path) throws Exception { return get(path, Tokens.withRole("quality")); }
    private static String report(Object order) { return ORDERS + order + "/inspection-report"; }
    private static JsonNode json(HttpResponse<String> r) { return Events.MAPPER.readTree(r.body()); }

    private static void conforms(String path, HttpResponse<String> r) {
        if (r.statusCode() == 401 || r.statusCode() == 403) return;
        String media = r.headers().firstValue("Content-Type").orElse("");
        if (r.statusCode() >= 400) {
            assertThat(media).as(r.body()).startsWith("application/problem+json");
            CONTRACT.validate(json(r), CONTRACT.response(path.equals(FINISHED) ? FINISHED : ORDERS + "{orderId}/inspection-report", "get", r.statusCode(), "application/problem+json"));
        } else if (path.equals(FINISHED)) {
            assertThat(media).startsWith("application/json");
            CONTRACT.validate(json(r), CONTRACT.response(FINISHED, "get", 200, "application/json"));
            assertThat(semanticErrors(json(r))).as(r.body()).isEmpty();
        } else {
            assertThat(media).isEqualTo("application/pdf");
            var operation = Events.read("contracts/inspection-report/inspection-report-v1.openapi.json").get("paths").get(ORDERS + "{orderId}/inspection-report");
            operation.at("/get/responses/200/headers").properties().forEach(h ->
                    assertThat(r.headers().firstValue(h.getKey()).orElse("")).as(h.getKey()).containsPattern(h.getValue().at("/schema/pattern").asString()));
        }
    }
    /** The problem of the dataset, character by character. */
    private static void problem(HttpResponse<String> r, String code) {
        assertThat(json(r)).isEqualTo(DATA.at("/examples/problems/" + code));
        assertThat(r.statusCode()).isEqualTo(DATA.at("/examples/problems/" + code + "/status").asInt());
    }

    // ---------------------------------------------------------------- rules the schemas cannot express

    private static List<String> semanticErrors(JsonNode v) {
        var errors = new ArrayList<String>();
        var seen = new HashSet<String>();
        JsonNode previous = null;
        for (var l : v.get("lots")) {
            String order = l.get("workOrderId").asString();
            if (!seen.add(order)) errors.add("one-entry-per-order");
            if (instant(l, "finishedAt").isBefore(instant(l, "openedAt"))) errors.add("finished-after-opened");
            if (!l.get("lotUrl").asString().equals(ORDERS + order + "/lot") || !l.get("reportUrl").asString().equals(report(order))) errors.add("urls-match-order");
            if (previous != null) {
                int compared = instant(previous, "finishedAt").compareTo(instant(l, "finishedAt"));
                if (compared < 0 || compared == 0 && previous.get("workOrderCode").asString().compareTo(l.get("workOrderCode").asString()) > 0) errors.add("finished-order");
            }
            previous = l;
        }
        return errors;
    }
    private static Instant instant(JsonNode v, String field) { return Instant.parse(v.get(field).asString()); }

    @Test
    void theContractAcceptsTheExamplesAndRefusesTheCounterexamples() {
        assertThat(DATA.get("validationCounterexamples").size()).isEqualTo(10);
        for (var c : DATA.get("validationCounterexamples")) {
            assertThat(CONTRACT.errors(c.get("value"), CONTRACT.component(c.get("schema").asString()))).as(c.get("id").asString()).isNotEmpty();
        }
        assertThat(DATA.get("semanticCounterexamples").size()).isEqualTo(4);
        for (var c : DATA.get("semanticCounterexamples")) {
            CONTRACT.validate(c.get("value"), CONTRACT.component(c.get("schema").asString()));
            assertThat(semanticErrors(c.get("value"))).as(c.get("id").asString()).contains(c.get("rule").asString());
        }
        for (String name : List.of("finishedLots", "finishedLotsEmpty")) {
            CONTRACT.validate(DATA.at("/examples/" + name), CONTRACT.component("FinishedLots"));
            assertThat(semanticErrors(DATA.at("/examples/" + name))).isEmpty();
        }
    }

    // ---------------------------------------------------------------- data

    private void lot(UUID order, String code, int quantity, String openedAt) {
        jdbc.update("INSERT INTO lots VALUES (?,?,?,?::timestamptz)", order, code, quantity, openedAt);
    }
    /** The starting data of a report of the dataset, row by row. */
    private void save(JsonNode report) {
        var order = UUID.fromString(DATA.at("/aliases/" + report.get("order").asString() + "/workOrderId").asString());
        lot(order, report.at("/lot/workOrderCode").asString(), report.at("/lot/quantity").asInt(), report.at("/lot/openedAt").asString());
        int number = 0;
        for (var p : report.get("pieces")) {
            String piece = p.get("pieceId").asString();
            jdbc.update("INSERT INTO pieces VALUES (?,?,?,?,?)", piece, order, ++number, "ACCEPTED", p.get("inspections").size());
            for (var i : p.get("inspections")) {
                jdbc.update("INSERT INTO inspections VALUES (?::uuid,?,?,?,?,?,?::timestamptz)", i.get("inspectionId").asString(), piece, i.get("inspectionNumber").asInt(),
                        i.get("outcome").asString(), i.path("defectCode").asString(null), i.path("notes").asString(null), i.get("inspectedAt").asString());
            }
            for (var r : p.get("completedReworks")) {
                jdbc.update("INSERT INTO completed_reworks VALUES (?::uuid,?,?,?::timestamptz)", r.get("reworkId").asString(), piece, r.get("inspectionNumber").asInt(), r.get("completedAt").asString());
            }
        }
    }
    /** A lot made by the database: the first piece has every inspection beyond one for each piece. */
    private UUID generated(String code, int pieces, int inspections, String note) {
        var order = UUID.randomUUID();
        lot(order, code, pieces, "2026-12-16T10:00:00Z");
        int digits = Math.max(3, Integer.toString(pieces).length()), extra = inspections - pieces;
        jdbc.update("INSERT INTO pieces SELECT ? || '-P' || lpad(n::text, ?, '0'), ?, n, 'ACCEPTED', CASE WHEN n = 1 THEN ? ELSE 1 END FROM generate_series(1, ?) n",
                code, digits, order, 1 + extra, pieces);
        jdbc.update("INSERT INTO inspections SELECT gen_random_uuid(), p.piece_id, i, CASE WHEN i = p.inspection_count THEN 'ACCEPTED' ELSE 'REJECTED' END, "
                + "CASE WHEN i = p.inspection_count THEN NULL ELSE 'OTHER' END, ?, timestamptz '2026-12-17T10:00:00Z' + i * interval '1 minute' "
                + "FROM pieces p, generate_series(1, p.inspection_count) i WHERE p.work_order_id = ?", note, order);
        return order;
    }
    private UUID finished(String code, String finishedAt) {
        var order = generated(code, 1, 1, null);
        jdbc.update("UPDATE inspections SET inspected_at = ?::timestamptz WHERE piece_id = ?", finishedAt, code + "-P001");
        return order;
    }
    private void openLot(UUID order) {
        assertThat(facts.apply(reader.read(Events.bytes(Events.example(order.equals(Events.PF026) ? "drillCompleted" : "millCompleted"))))).hasToString("APPLIED");
    }
    private int inspect(UUID order, String piece, int number, String body) throws Exception {
        return CLIENT.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + ORDERS + order + "/pieces/" + piece + "/inspections/" + number))
                .header("Authorization", "Bearer " + Tokens.withRole("quality")).header("Content-Type", "application/json").timeout(Duration.ofSeconds(15))
                .PUT(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.discarding()).statusCode();
    }
    private List<String> codes() throws Exception { return json(get(FINISHED)).get("lots").valueStream().map(l -> l.get("workOrderCode").asString()).toList(); }

    // ---------------------------------------------------------------- AC18-02, scenario report-of-finished-lots

    /** The list, and the data handed over for the two reports; the text of the PDF belongs to the third stage. */
    @Test
    void finishedLotsAreListedAndTheirReportsReceiveEveryFact() throws Exception {
        printing();
        for (var c : DATA.at("/reports/cases")) save(c);
        assertThat(json(get(FINISHED))).isEqualTo(DATA.at("/examples/finishedLots"));
        calls(0, 0);
        var open = CLIENT.send(request(OPEN, Tokens.withRole("quality"), null), HttpResponse.BodyHandlers.ofString());
        assertThat(open.statusCode()).isEqualTo(200);
        assertThat(json(open)).isEqualTo(Events.MAPPER.readTree("{\"lots\":[]}"));
        int asked = 0;
        for (var c : DATA.at("/reports/cases")) {
            var order = UUID.fromString(DATA.at("/aliases/" + c.get("order").asString() + "/workOrderId").asString());
            var r = get(report(order));
            assertThat(r.statusCode()).isEqualTo(200);
            assertThat(r.body()).isEqualTo(new String(PDF, StandardCharsets.US_ASCII));
            assertThat(r.headers().firstValue("Content-Disposition")).hasValue("attachment; filename=\"" + c.get("fileName").asString() + "\"");
            calls(++asked, asked);
            same(printed.getLast(), c);
        }
        // Asked again, in capital letters: same data, nothing kept in between.
        assertThat(get(report(Events.PF026.toString().toUpperCase())).statusCode()).isEqualTo(200);
        calls(3, 3);
        assertThat(printed.get(2)).isEqualTo(printed.get(0));
    }
    private static void same(ReportData data, JsonNode expected) {
        assertThat(Events.MAPPER.<JsonNode>valueToTree(data.specification())).isEqualTo(expected.get("specification"));
        assertThat(data.lot().workOrderCode()).isEqualTo(expected.at("/lot/workOrderCode").asString());
        assertThat(data.lot().quantity()).isEqualTo(expected.at("/lot/quantity").asInt());
        assertThat(data.lot().openedAt()).isEqualTo(instant(expected.get("lot"), "openedAt"));
        assertThat(data.finishedAt()).isEqualTo(instant(expected.get("lot"), "finishedAt"));
        assertThat(facts(data)).isEqualTo(facts(expected));
        var events = facts(data);
        assertThat(events.stream().filter(e -> !e.contains("rilavorazione"))).hasSize(expected.at("/expect/inspections").asInt());
        assertThat(events.stream().filter(e -> e.contains("rilavorazione"))).hasSize(expected.at("/expect/completedReworks").asInt());
    }
    /** One line for each fact, in the order of the report. */
    private static List<String> facts(ReportData data) {
        var all = new ArrayList<String>();
        for (var p : data.pieces()) for (var i : p.inspections()) {
            var r = i.inspection().report();
            all.add(p.pieceId() + " " + i.inspection().number() + " " + r.outcome() + " " + r.defectCode() + " " + r.notes() + " " + i.inspection().inspectedAt());
            if (i.reworkCompletedAt() != null) all.add(p.pieceId() + " rilavorazione " + i.reworkCompletedAt());
        }
        return all;
    }
    private static List<String> facts(JsonNode expected) {
        var all = new ArrayList<String>();
        for (var p : expected.get("pieces")) for (var i : p.get("inspections")) {
            String piece = p.get("pieceId").asString();
            all.add(piece + " " + i.get("inspectionNumber").asInt() + " " + i.get("outcome").asString() + " " + i.path("defectCode").asString(null)
                    + " " + i.path("notes").asString(null) + " " + instant(i, "inspectedAt"));
            for (var r : p.get("completedReworks")) if (r.get("inspectionNumber").equals(i.get("inspectionNumber"))) all.add(piece + " rilavorazione " + instant(r, "completedAt"));
        }
        return all;
    }

    @Test
    void onlyFinishedLotsTheLatestFirstThenByCode() throws Exception {
        assertThat(json(get(FINISHED))).isEqualTo(DATA.at("/examples/finishedLotsEmpty"));
        String at = "2026-12-18T10:00:00Z";
        for (String code : List.of("PF-B", "PF-A", "PF-10", "PF-2")) finished(code, at);
        finished("PF-NEW", "2026-12-18T10:00:00.000001Z");
        finished("PF-OLD", "2026-12-17T10:00:00Z");
        // One piece away from the end, in the three ways it may happen.
        for (String state : List.of("REJECTED", "AWAITING_REINSPECTION")) {
            String code = "PF-" + state.replace('_', '-');
            generated(code, 3, 3, null);
            jdbc.update("UPDATE pieces SET status = ? WHERE piece_id = ?", state, code + "-P002");
        }
        var missing = generated("PF-M", 3, 3, null);
        jdbc.update("DELETE FROM inspections WHERE piece_id = 'PF-M-P002'"); jdbc.update("DELETE FROM pieces WHERE piece_id = 'PF-M-P002'");
        lot(UUID.randomUUID(), "PF-EMPTY", 2, at);
        assertThat(codes()).containsExactly("PF-NEW", "PF-10", "PF-2", "PF-A", "PF-B", "PF-OLD");
        problem(get(report(missing)), "LOT_NOT_FINISHED");
        // A lot is in one list or in the other, or in neither while a piece is rejected.
        var open = json(CLIENT.send(request(OPEN, Tokens.withRole("quality"), null), HttpResponse.BodyHandlers.ofString()));
        assertThat(open.get("lots").valueStream().map(l -> l.get("workOrderCode").asString())).containsExactlyInAnyOrder("PF-AWAITING-REINSPECTION", "PF-M", "PF-EMPTY");
    }

    // ---------------------------------------------------------------- AC18-03, scenario lot-not-finished

    @Test
    void aReportExistsOnlyWhenTheLastPieceIsAccepted() throws Exception {
        printing();
        var scenario = DATA.get("scenarios").valueStream().filter(s -> s.get("id").asString().equals("lot-not-finished")).findFirst().orElseThrow();
        for (var step : scenario.get("steps")) {
            String action = step.get("action").asString(), label = "passo " + step.get("n").asInt() + " " + action;
            var expect = step.path("expect");
            production.calls.clear(); printed.clear();
            switch (action) {
                case "openLot" -> openLot(Events.PFD005);
                case "reworkCompleted" -> assertThat(facts.apply(reader.read(Events.bytes(Events.rework(Events.PFD005, "PF-DEMO-005", step.get("pieceId").asString(),
                        step.get("inspectionNumber").asInt()))))).hasToString("APPLIED");
                case "inspect" -> assertThat(inspect(Events.PFD005, step.get("pieceId").asString(), step.get("inspectionNumber").asInt(), step.get("body").toString()))
                        .as(label).isEqualTo(expect.get("http").asInt());
                case "listFinishedLots" -> {
                    var lots = json(get(FINISHED));
                    if (expect.has("body")) assertThat(lots).as(label).isEqualTo(DATA.at("/examples/" + expect.get("body").asString()));
                    else assertThat(lots.get("lots").valueStream().map(l -> l.get("workOrderId").asString())).as(label).containsExactly(Events.PFD005.toString());
                }
                case "getReport" -> {
                    var r = get(report(step.has("orderId") ? step.get("orderId").asString() : Events.PFD005));
                    assertThat(r.statusCode()).as(label + " " + r.body()).isEqualTo(expect.get("http").asInt());
                    if (expect.has("code")) problem(r, expect.get("code").asString());
                    calls(expect.get("productionCalls").asInt(), expect.get("gotenbergCalls").asInt());
                }
                default -> throw new AssertionError(label);
            }
        }
        assertThat(facts(printed.getLast())).filteredOn(f -> f.startsWith("PF-DEMO-005-P005")).hasSize(3);
    }

    // ---------------------------------------------------------------- AC18-04

    @Test
    void permissionsComeFirstWhateverTheStateOfTheLot() throws Exception {
        openLot(Events.PF026);
        var complete = generated("PF-OK", 2, 2, null);
        var large = generated("PF-BIG", 201, 201, null);
        var paths = new ArrayList<String>(List.of(FINISHED));
        for (Object order : List.of("non-un-uuid", UUID.randomUUID(), Events.PF026, large, complete)) paths.add(report(order));
        Callable<Void> refused = () -> {
            for (String path : paths) {
                for (String token : Arrays.asList(null, "not-a-jwt", Tokens.expired(), Tokens.signedByAnother(), Tokens.fromAnotherIssuer(), Tokens.forAudience("protoforge-production"))) {
                    assertThat(get(path, token).statusCode()).as(path).isEqualTo(401);
                }
                for (String role : List.of("production", "maintenance", "viewer", "inventory")) assertThat(get(path, Tokens.withRole(role)).statusCode()).as(path + " " + role).isEqualTo(403);
            }
            return null;
        };
        refused.call();
        QualityDatabase.pause();
        try { refused.call(); } finally { QualityDatabase.unpause(); }
        calls(0, 0);
        // Only the reading is open.
        for (String path : List.of(FINISHED, report(complete))) {
            var post = HttpRequest.newBuilder(request(path, Tokens.withRole("quality"), null), (name, value) -> true).POST(HttpRequest.BodyPublishers.noBody()).build();
            assertThat(CLIENT.send(post, HttpResponse.BodyHandlers.discarding()).statusCode()).isEqualTo(403);
        }
    }

    /** The same rule on the methods, for whoever should call them without passing from the routes. */
    @Test
    void theMethodsRequireTheRoleToo() {
        var order = generated("PF-OK", 1, 1, null);
        try {
            SecurityContextHolder.clearContext();
            assertThatThrownBy(reports::finishedLots).isInstanceOf(AuthenticationCredentialsNotFoundException.class);
            assertThatThrownBy(() -> reports.report(order)).isInstanceOf(AuthenticationCredentialsNotFoundException.class);
            for (String role : List.of("production", "maintenance", "viewer")) {
                SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken("test", null, "ROLE_" + role));
                assertThatThrownBy(reports::finishedLots).isInstanceOf(AccessDeniedException.class);
                assertThatThrownBy(() -> reports.report(order)).isInstanceOf(AccessDeniedException.class);
            }
            SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken("test", null, "ROLE_quality"));
            assertThat(reports.finishedLots()).hasSize(1);
        } finally {
            SecurityContextHolder.clearContext();
        }
        calls(0, 0);
    }

    // ---------------------------------------------------------------- AC18-07

    @Test
    void everyEarlierCheckWinsAndCallsNobody() throws Exception {
        openLot(Events.PF026);
        var complete = generated("PF-OK", 2, 2, null);
        for (String id : List.of("non-un-uuid", "1-1-1-1-1", complete + "0", complete + "%20", complete + "%0A")) problem(get(report(id)), "VALIDATION_ERROR");
        problem(get(report(UUID.randomUUID())), "LOT_NOT_FOUND");
        problem(get(report(Events.PF026)), "LOT_NOT_FINISHED");
        // Too large and not finished: the first check of the two wins.
        var large = generated("PF-BIG", 201, 1001, null);
        jdbc.update("UPDATE pieces SET status = 'REJECTED' WHERE piece_id = 'PF-BIG-P201'");
        problem(get(report(large)), "LOT_NOT_FINISHED");
        jdbc.update("UPDATE pieces SET status = 'ACCEPTED' WHERE piece_id = 'PF-BIG-P201'");
        problem(get(report(large)), "REPORT_TOO_LARGE");
        QualityDatabase.pause();
        try {
            problem(get(report("non-un-uuid")), "VALIDATION_ERROR");
            for (Object order : List.of(UUID.randomUUID(), Events.PF026, large, complete)) problem(get(report(order)), "DATABASE_UNAVAILABLE");
            problem(get(FINISHED), "DATABASE_UNAVAILABLE");
        } finally {
            QualityDatabase.unpause();
        }
        calls(0, 0);

        // The specification comes before the PDF, which is not asked for without it.
        production.behaviour = TrialProduction.refuse(Status.Code.UNAUTHENTICATED);
        problem(get(report(complete)), "SPECIFICATION_UNAVAILABLE");
        calls(1, 0);
    }

    /** The service as it is today, with its own printer: every check passes, then there is no PDF. Remove with the provisional printer. */
    @Test
    void untilTheThirdStageThePdfIsNotAvailable(CapturedOutput output) throws Exception {
        openLot(Events.PFD005);
        for (int n = 1; n <= 5; n++) assertThat(inspect(Events.PFD005, "PF-DEMO-005-P00" + n, 1, "{\"outcome\":\"ACCEPTED\",\"notes\":\"testo riservato\"}")).isEqualTo(201);
        // Also for who accepts only the PDF: an error is never a 406.
        for (String accept : Arrays.asList(BOTH, "application/pdf", "application/json", null)) {
            var r = CLIENT.send(request(report(Events.PFD005), Tokens.withRole("quality"), accept), HttpResponse.BodyHandlers.ofString());
            conforms(report(Events.PFD005), r);
            problem(r, "REPORT_UNAVAILABLE");
        }
        calls(4, 4);
        assertThat(output.getAll()).contains("Rapporto non disponibile: generazione non ancora realizzata, commessa " + Events.PFD005).doesNotContain("testo riservato");
    }

    // ---------------------------------------------------------------- AC18-15

    @Test
    void theLimitsOfTheContractAreTheLastAccepted() throws Exception {
        printing();
        var cases = DATA.at("/reports/limits/cases");
        assertThat(cases.size()).isEqualTo(3);
        for (var c : cases) {
            String id = c.get("id").asString();
            int pieces = c.get("pieces").asInt(), inspections = c.get("inspections").asInt();
            var order = generated("PF-" + id.toUpperCase(), pieces, inspections, "é".repeat(500));
            production.behaviour = ANY_ORDER;
            production.calls.clear(); printed.clear();
            var statistics = statistics();
            var r = get(report(order));
            assertThat(r.statusCode()).as(id + " " + r.body()).isEqualTo(c.at("/expect/http").asInt());
            if (r.statusCode() == 200) {
                calls(1, 1);
                assertThat(printed.getFirst().pieces()).hasSize(pieces);
                assertThat(facts(printed.getFirst())).hasSize(inspections);
            } else {
                problem(r, c.at("/expect/code").asString());
                calls(c.at("/expect/productionCalls").asInt(), c.at("/expect/gotenbergCalls").asInt());
                assertThat(statistics.getEntityLoadCount()).as("solo il lotto è stato caricato").isEqualTo(1);
            }
            // A lot beyond the limits stays in the list.
            assertThat(codes()).contains("PF-" + id.toUpperCase());
        }
    }

    private Statistics statistics() {
        var statistics = persistence.unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();
        return statistics;
    }

    @Test
    void theQueriesDoNotGrowWithTheData() throws Exception {
        printing();
        production.behaviour = ANY_ORDER;
        var small = generated("PF-S", 1, 1, null);
        var statistics = statistics();
        codes();
        long list = statistics.getPrepareStatementCount();
        statistics.clear();
        assertThat(get(report(small)).statusCode()).isEqualTo(200);
        long report = statistics.getPrepareStatementCount();
        var big = generated("PF-L", 50, 120, "nota");
        for (int i = 0; i < 20; i++) finished("PF-" + i, "2026-12-18T10:00:00Z");
        statistics.clear();
        assertThat(codes()).hasSize(22);
        assertThat(statistics.getPrepareStatementCount()).isEqualTo(list).isEqualTo(1);
        statistics.clear();
        assertThat(get(report(big)).statusCode()).isEqualTo(200);
        assertThat(statistics.getPrepareStatementCount()).isEqualTo(report).isEqualTo(3);
    }

    // ---------------------------------------------------------------- order and consistency of the data

    /** By number, not by instant: the clocks of Production and Quality may disagree. */
    @Test
    void theHistoryFollowsTheNumbersEvenIfTheClocksDisagree() throws Exception {
        printing();
        openLot(Events.PFD005);
        // Saved from the last to the first, with the rework dated before the rejection it remedies.
        for (int n = 5; n >= 1; n--) {
            String piece = PieceIdentity.id("PF-DEMO-005", 5, n);
            assertThat(inspect(Events.PFD005, piece, 1, "{\"outcome\":\"REJECTED\",\"defectCode\":\"OTHER\"}")).isEqualTo(201);
            assertThat(facts.apply(reader.read(Events.bytes(Events.rework(Events.PFD005, "PF-DEMO-005", piece, 1))))).hasToString("APPLIED");
            assertThat(inspect(Events.PFD005, piece, 2, "{\"outcome\":\"ACCEPTED\"}")).isEqualTo(201);
        }
        assertThat(get(report(Events.PFD005)).statusCode()).isEqualTo(200);
        var expected = new ArrayList<String>();
        for (int n = 1; n <= 5; n++) for (String what : List.of(" 1 REJECTED OTHER", " rilavorazione 2026-12-17T14:00:01Z", " 2 ACCEPTED null")) expected.add("PF-DEMO-005-P00" + n + what);
        var facts = facts(printed.getFirst());
        assertThat(facts).hasSameSizeAs(expected);
        for (int i = 0; i < expected.size(); i++) assertThat(facts.get(i)).startsWith(expected.get(i));
    }

    /** The last piece is accepted after the lot has been read and before its pieces are: the snapshot does not see it. */
    @Test
    void aLotThatFinishesDuringTheReadingIsNotFinishedYet() throws Exception {
        printing();
        openLot(Events.PFD005);
        for (int n = 1; n <= 4; n++) assertThat(inspect(Events.PFD005, "PF-DEMO-005-P00" + n, 1, "{\"outcome\":\"ACCEPTED\"}")).isEqualTo(201);
        var status = new CompletableFuture<Integer>();
        doAnswer(call -> {
            if (!status.isDone()) status.complete(inspect(Events.PFD005, "PF-DEMO-005-P005", 1, "{\"outcome\":\"ACCEPTED\"}"));
            return call.callRealMethod();
        }).when(store).reportSize(any());
        problem(get(report(Events.PFD005)), "LOT_NOT_FINISHED");
        assertThat(status.get()).isEqualTo(201);
        calls(0, 0);
        assertThat(get(report(Events.PFD005)).statusCode()).isEqualTo(200);
        assertThat(facts(printed.getFirst())).hasSize(5);
    }

    /** Readers that never stop while the lot finishes: refused, then complete. Never a report with a missing piece. */
    @Test
    void readersSeeTheLotBeforeOrAfterNeverHalf() throws Exception {
        printing();
        openLot(Events.PFD005);
        for (int n = 1; n <= 4; n++) assertThat(inspect(Events.PFD005, "PF-DEMO-005-P00" + n, 1, "{\"outcome\":\"ACCEPTED\"}")).isEqualTo(201);
        var stop = new AtomicBoolean();
        var refused = new CountDownLatch(4); var complete = new CountDownLatch(4);
        try (var readers = Executors.newFixedThreadPool(4)) {
            var running = new ArrayList<Future<List<Integer>>>();
            for (int i = 0; i < 4; i++) running.add(readers.submit(() -> {
                var seen = new ArrayList<Integer>();
                while (!stop.get()) {
                    // The list first: once a lot is there, its report exists.
                    boolean listed = codes().contains("PF-DEMO-005");
                    int status = get(report(Events.PFD005)).statusCode();
                    if (listed) assertThat(status).isEqualTo(200);
                    if (!seen.contains(status)) { seen.add(status); (status == 200 ? complete : refused).countDown(); }
                }
                return seen;
            }));
            try {
                assertThat(refused.await(15, TimeUnit.SECONDS)).isTrue();
                assertThat(inspect(Events.PFD005, "PF-DEMO-005-P005", 1, "{\"outcome\":\"ACCEPTED\"}")).isEqualTo(201);
                complete.await(15, TimeUnit.SECONDS);
            } finally {
                stop.set(true);
            }
            for (var r : running) assertThat(r.get(20, TimeUnit.SECONDS)).containsExactly(409, 200);
        }
        assertThat(printed).isNotEmpty().allSatisfy(data -> assertThat(facts(data)).hasSize(5));
    }

    // ---------------------------------------------------------------- connections

    /** More reports than connections of the pool: if one were kept, the inspection would find none. */
    @Test
    void noConnectionIsHeldWhileWaiting() throws Exception {
        openLot(Events.PFD005);
        var complete = generated("PF-OK", 2, 2, null);
        production.behaviour = TrialProduction.SILENT;
        int readers = pool.getMaximumPoolSize() + 2;
        String token = Tokens.withRole("quality");
        var waiting = new ArrayList<CompletableFuture<HttpResponse<String>>>();
        for (int i = 0; i < readers; i++) waiting.add(CLIENT.sendAsync(request(report(complete), token, BOTH), HttpResponse.BodyHandlers.ofString()));
        long end = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (production.calls.size() < readers && System.nanoTime() < end) Thread.sleep(10);
        calls(readers, 0);
        int busy = pool.getHikariPoolMXBean().getActiveConnections();
        int recorded = inspect(Events.PFD005, "PF-DEMO-005-P001", 1, "{\"outcome\":\"ACCEPTED\"}");
        assertThat(waiting).as("rapporti ancora in attesa").noneMatch(CompletableFuture::isDone);
        assertThat(busy).as("connessioni occupate durante l'attesa").isZero();
        assertThat(recorded).isEqualTo(201);
        for (var r : waiting) problem(r.get(15, TimeUnit.SECONDS), "SPECIFICATION_UNAVAILABLE");
        calls(readers, 0);

        // Nor while the PDF is being made.
        production.behaviour = ANY_ORDER;
        var during = new CompletableFuture<List<Object>>();
        doAnswer(call -> {
            during.complete(List.of(pool.getHikariPoolMXBean().getActiveConnections(), TransactionSynchronizationManager.isActualTransactionActive()));
            return PDF;
        }).when(printer).print(any());
        assertThat(get(report(complete)).statusCode()).isEqualTo(200);
        assertThat(during.get(1, TimeUnit.SECONDS)).containsExactly(0, false);
    }
}
