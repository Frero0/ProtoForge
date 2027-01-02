package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;

import com.google.protobuf.ByteString;
import com.google.protobuf.UnknownFieldSet;
import com.zaxxer.hikari.HikariDataSource;
import io.grpc.Status;
import it.protoforge.quality.application.ProductionFacts;
import it.protoforge.quality.infrastructure.messaging.EventReader;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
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
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;

/** AC16-06…10 over HTTP, with the real JWT decoder, PostgreSQL and a Production on a real port that does what the test says. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ExtendWith(OutputCaptureExtension.class)
class SpecificationApiTests {
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static final String ORDERS = "/api/quality/work-orders/";
    private static final ContractSchema CONTRACT = new ContractSchema(Events.read("contracts/work-order-specification/work-order-specification-v1.openapi.json"));
    private static final JsonNode DATA = Events.read("contracts/work-order-specification/work-order-specification-demo-data.json");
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

    @BeforeEach
    void isolate() {
        QualityTables.clear(jdbc);
        production.calls.clear();
        production.behaviour = TrialProduction.ANSWERS;
    }
    private void openLot(UUID order) {
        assertThat(facts.apply(reader.read(Events.bytes(Events.example(order.equals(Events.PF026) ? "drillCompleted" : "millCompleted"))))).hasToString("APPLIED");
    }

    // ---------------------------------------------------------------- HTTP

    private HttpRequest request(Object order, String token) {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + ORDERS + order + "/specification")).timeout(Duration.ofSeconds(15));
        if (token != null) request.header("Authorization", "Bearer " + token);
        return request.build();
    }
    private static JsonNode body(HttpResponse<String> r) {
        String media = r.statusCode() < 400 ? "application/json" : "application/problem+json";
        assertThat(r.headers().firstValue("Content-Type").orElse("")).as(r.body()).startsWith(media);
        var body = Events.MAPPER.readTree(r.body());
        CONTRACT.validate(body, CONTRACT.response(ORDERS + "{orderId}/specification", "get", r.statusCode(), media));
        assertThat(r.body()).doesNotContain("testo riservato", "aggiunta futura", "Exception");
        return body;
    }
    private HttpResponse<String> read(Object order, String token) throws Exception { return CLIENT.send(request(order, token), HttpResponse.BodyHandlers.ofString()); }
    private HttpResponse<String> read(Object order) throws Exception { return read(order, Tokens.withRole("quality")); }

    /** The problem of the dataset, character by character. */
    private static void problem(HttpResponse<String> r, String code) {
        assertThat(body(r)).isEqualTo(DATA.at("/examples/problems/" + code));
        assertThat(r.statusCode()).isEqualTo(DATA.at("/examples/problems/" + code + "/status").asInt());
    }

    // ---------------------------------------------------------------- AC16-06

    @Test
    void theSchemaAcceptsTheExamplesAndRefusesTheCounterexamples() {
        var schema = CONTRACT.component("WorkOrderSpecification");
        assertThat(DATA.get("validationCounterexamples").size()).isEqualTo(6);
        for (var c : DATA.get("validationCounterexamples")) assertThat(CONTRACT.errors(c.get("value"), schema)).as(c.get("id").asString()).isNotEmpty();
        // Valid for the schema: only the check of Quality can refuse them (AC16-09).
        for (var c : DATA.get("semanticCounterexamples")) CONTRACT.validate(c.get("value"), schema);
        for (String name : new String[] {"pf026", "pfDemo005"}) CONTRACT.validate(DATA.at("/examples/" + name), schema);
    }

    @Test
    void theSpecificationOfTwoOrdersWithTheTokenOfWhoAsks() throws Exception {
        openLot(Events.PF026); openLot(Events.PFD005);
        String first = Tokens.withRole("quality"), second = Tokens.forAudience("protoforge-quality");
        assertThat(body(read(Events.PF026, first))).isEqualTo(DATA.at("/examples/pf026"));
        assertThat(body(read(Events.PFD005, second))).isEqualTo(DATA.at("/examples/pfDemo005"));
        assertThat(body(read(Events.PF026.toString().toUpperCase(), first))).isEqualTo(DATA.at("/examples/pf026"));
        assertThat(production.calls).containsExactly("Bearer " + first, "Bearer " + second, "Bearer " + first);
    }

    // ---------------------------------------------------------------- AC16-07

    @Test
    void everyEarlierRefusalStopsBeforeProduction() throws Exception {
        openLot(Events.PF026);
        for (Object order : new Object[] {Events.PF026, Events.PFD005, "non-un-uuid"}) {
            for (String token : new String[] {null, "not-a-jwt", Tokens.expired(), Tokens.signedByAnother(), Tokens.fromAnotherIssuer(), Tokens.forAudience("protoforge-production")}) {
                assertThat(read(order, token).statusCode()).isEqualTo(401);
            }
            for (String role : new String[] {"production", "maintenance", "viewer"}) assertThat(read(order, Tokens.withRole(role)).statusCode()).isEqualTo(403);
        }
        for (String id : new String[] {"non-un-uuid", "1-1-1-1-1", Events.PF026 + "0", Events.PF026 + "%20"}) problem(read(id), "VALIDATION_ERROR");
        problem(read(Events.PFD005), "LOT_NOT_FOUND");

        QualityDatabase.pause();
        try {
            assertThat(read(Events.PF026, null).statusCode()).isEqualTo(401);
            assertThat(read(Events.PF026, Tokens.withRole("viewer")).statusCode()).isEqualTo(403);
            problem(read("non-un-uuid"), "VALIDATION_ERROR");
            problem(read(Events.PF026), "DATABASE_UNAVAILABLE");
            problem(read(Events.PFD005), "DATABASE_UNAVAILABLE");
        } finally {
            QualityDatabase.unpause();
        }
        assertThat(production.calls).isEmpty();
        assertThat(read(Events.PF026).statusCode()).isEqualTo(200);
        assertThat(production.calls).hasSize(1);
    }

    // ---------------------------------------------------------------- AC16-08, AC16-09

    /** The only line about it: category and order, nothing received. */
    private static void logged(CapturedOutput output, int from, String category) {
        String log = output.toString().substring(from);
        assertThat(log).containsOnlyOnce("Specifica non disponibile: " + category + " commessa " + Events.PF026).doesNotContain("testo riservato");
        for (String call : production.calls) for (String part : call.replace("Bearer ", "").split("\\.")) assertThat(log).doesNotContain(part);
    }

    @Test
    void everyFailureOfProductionIsTheSameProblem(CapturedOutput output) throws Exception {
        openLot(Events.PF026);
        var tried = new ArrayList<Status.Code>();
        for (var c : DATA.at("/statusMapping/cases")) {
            var code = Status.Code.valueOf(c.get("grpcStatus").asString());
            if (code == Status.Code.OK) continue;
            production.calls.clear();
            production.behaviour = TrialProduction.refuse(code);
            int from = output.length();
            problem(read(Events.PF026), c.at("/expect/code").asString());
            logged(output, from, c.get("logCategory").asString());
            assertThat(production.calls).as(c.toString()).hasSize(1);
            tried.add(code);
        }
        assertThat(tried).hasSize(9);
        for (var code : Status.Code.values()) {
            if (code == Status.Code.OK || tried.contains(code)) continue;
            production.behaviour = TrialProduction.refuse(code);
            int from = output.length();
            problem(read(Events.PF026), "SPECIFICATION_UNAVAILABLE");
            assertThat(output.toString().substring(from)).contains("Specifica non disponibile: UNEXPECTED ");
        }
    }

    @Test
    void anUnusableAnswerIsNotShownAndAnUnknownFieldIsIgnored(CapturedOutput output) throws Exception {
        openLot(Events.PF026);
        var cases = new ArrayList<JsonNode>();
        DATA.at("/grpcResponses/cases").forEach(cases::add);
        assertThat(cases).hasSize(7);
        // The dataset leaves out one field at a time only for some of them.
        for (String field : new String[] {"workOrderId", "specificationId", "materialCode"}) {
            var response = cases.getFirst().get("response").deepCopy();
            ((tools.jackson.databind.node.ObjectNode) response).remove(field);
            cases.add(Events.MAPPER.createObjectNode().put("id", field + "-absent").<tools.jackson.databind.node.ObjectNode>set("response", response)
                    .set("expect", Events.MAPPER.createObjectNode().put("http", 503).put("code", "SPECIFICATION_UNAVAILABLE")));
        }
        for (var c : cases) {
            var response = TrialProduction.message(c.get("response"));
            if (c.has("unknownField")) {
                response = response.toBuilder().setUnknownFields(UnknownFieldSet.newBuilder().addField(c.at("/unknownField/number").asInt(),
                        UnknownFieldSet.Field.newBuilder().addLengthDelimited(ByteString.copyFromUtf8(c.at("/unknownField/value").asString())).build()).build()).build();
            }
            production.calls.clear();
            production.behaviour = TrialProduction.answer(response);
            int from = output.length();
            var r = read(Events.PF026);
            assertThat(r.statusCode()).as(c.get("id").asString()).isEqualTo(c.at("/expect/http").asInt());
            if (r.statusCode() == 200) assertThat(body(r)).isEqualTo(DATA.at("/examples/pf026"));
            else { problem(r, c.at("/expect/code").asString()); logged(output, from, "INCONSISTENT"); }
            assertThat(production.calls).hasSize(1);
        }
    }

    // ---------------------------------------------------------------- AC16-10

    /** More reads than connections of the pool: if one were kept, the inspection would find none. */
    @Test
    void aSilentProductionCostsThreeSecondsOneCallAndNoConnection(CapturedOutput output) throws Exception {
        openLot(Events.PF026);
        production.behaviour = TrialProduction.SILENT;
        String token = Tokens.withRole("quality");
        int readers = pool.getMaximumPoolSize() + 2, from = output.length();
        long start = System.nanoTime();
        var waiting = new ArrayList<CompletableFuture<HttpResponse<String>>>();
        for (int i = 0; i < readers; i++) waiting.add(CLIENT.sendAsync(request(Events.PF026, token), HttpResponse.BodyHandlers.ofString()));
        while (production.calls.size() < readers && System.nanoTime() - start < TimeUnit.SECONDS.toNanos(10)) Thread.sleep(10);
        assertThat(production.calls).hasSize(readers);
        int busy = pool.getHikariPoolMXBean().getActiveConnections();
        var inspection = CLIENT.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + ORDERS + Events.PF026 + "/pieces/PF-026-P001/inspections/1"))
                .header("Authorization", "Bearer " + token).header("Content-Type", "application/json").timeout(Duration.ofSeconds(15))
                .PUT(HttpRequest.BodyPublishers.ofString("{\"outcome\":\"REJECTED\",\"defectCode\":\"DIMENSION_OUT_OF_TOLERANCE\"}")).build(), HttpResponse.BodyHandlers.ofString());
        assertThat(waiting).as("letture ancora in attesa").noneMatch(CompletableFuture::isDone);
        assertThat(busy).as("connessioni occupate durante l'attesa").isZero();
        assertThat(inspection.statusCode()).as(inspection.body()).isEqualTo(201);
        for (var r : waiting) problem(r.get(15, TimeUnit.SECONDS), "SPECIFICATION_UNAVAILABLE");
        // Three seconds, the reading of the lot and a margin for a busy PC.
        assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(6));
        assertThat(production.calls).as("nessuna ripetizione").hasSize(readers);
        assertThat(output.toString().substring(from).split("Specifica non disponibile: TIMEOUT", -1)).hasSize(readers + 1);
        production.behaviour = TrialProduction.ANSWERS;
        assertThat(read(Events.PF026).statusCode()).isEqualTo(200);
    }
}
