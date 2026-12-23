package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;

import it.protoforge.production.application.IncomingEvents.Unprocessable;
import it.protoforge.production.application.MachineFacts;
import it.protoforge.production.infrastructure.messaging.EventReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * TSK-12, plan and stopped machines over HTTP with the real JWT decoder and PostgreSQL: scenarios and races of the
 * dataset. The stoppages are applied as the listener does, from the messages of Maintenance.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(MachineStoppageTests.Inventory.class)
class MachineStoppageTests {
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static final String ORDERS = "/api/production/work-orders", STOPPAGES = "/api/production/machine-stoppages", RESOURCES = "/api/production/resources";
    private static final String SAW = "MC-SAW-01";
    private static final ContractSchema CONTRACT = new ContractSchema(Events.read("contracts/machine-stoppages/machine-stoppages-v1.openapi.json"));
    private static final ContractSchema PLANNING = new ContractSchema(Events.read("contracts/work-planning/work-planning-v1.openapi.json"));
    private static final JsonNode DATA = Events.read("contracts/machine-stoppages/machine-stoppages-demo-data.json");
    private static final JsonNode REGISTRY = Events.read("contracts/work-planning/work-planning-demo-data.json").get("machines");
    private static final JsonNode REQUESTS = Events.read("contracts/production/work-orders-demo-data.json").get("examples");

    @TestConfiguration
    static class Inventory { @Bean @Primary FakeInventory fakeInventory() { return new FakeInventory(); } }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> PlanningDatabase.url("production"));
        registry.add("spring.datasource.username", () -> "production_app");
        registry.add("spring.datasource.password", () -> "production-test-only");
        registry.add("spring.jpa.properties.hibernate.session_factory.statement_inspector", StatementPause.class::getName);
        Tokens.register(registry);
    }

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired FakeInventory inventory;
    @Autowired MachineFacts facts;
    @Autowired EventReader reader;
    private final Map<String, JsonNode> orders = new HashMap<>();
    private final Map<String, String> requests = new HashMap<>();

    @BeforeEach
    void isolate() throws Exception {
        StatementPause.disarm();
        clean();
        inventory.reset();
        // Setup shared by every scenario and race of the dataset: two orders with their materials reserved.
        for (String alias : List.of("PF026", "PFD005")) {
            var request = (ObjectNode) REQUESTS.get(alias.equals("PF026") ? "create" : "secondCreate").deepCopy();
            request.put("code", "T12-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase());
            var order = send("POST", ORDERS, request.toString(), Map.of());
            assertThat(order.status()).isEqualTo(201);
            orders.put(alias, order.body());
            var reservation = send("POST", ORDERS + "/" + id(alias) + "/material-reservations", "{}", Map.of("Idempotency-Key", UUID.randomUUID().toString()));
            assertThat(reservation.status()).isEqualTo(201);
            requests.put(alias, reservation.body().get("requestId").asString());
        }
    }
    @AfterEach void after() { StatementPause.disarm(); clean(); }
    private void clean() {
        jdbc.execute("DELETE FROM work_plan_completions; DELETE FROM work_plan_assignments; DELETE FROM work_plan_operations; DELETE FROM machine_states; DELETE FROM inbox_events; DELETE FROM outbox_events");
    }
    private String id(String alias) { return orders.get(alias).get("id").asString(); }

    // ---------------------------------------------------------------- HTTP

    record Response(int status, JsonNode body, String media) {
        String outcome() { return body != null && body.has("code") && status >= 400 ? status + " " + body.get("code").asString() : String.valueOf(status); }
    }

    private Response send(String method, String path, String body, Map<String, String> headers) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15));
        if (!headers.containsKey("Authorization")) request.header("Authorization", "Bearer " + Tokens.withRole("production"));
        headers.forEach((name, value) -> { if (!value.isEmpty()) request.header(name, value); });
        if (body != null) request.header("Content-Type", "application/json");
        request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        var r = CLIENT.send(request.build(), HttpResponse.BodyHandlers.ofString());
        var response = new Response(r.statusCode(), r.body().isEmpty() ? null : Events.MAPPER.readTree(r.body()), r.headers().firstValue("Content-Type").orElse(""));
        conforms(method, path, response);
        return response;
    }
    private static void conforms(String method, String path, Response r) {
        if (r.status() == 401 || r.status() == 403) return;
        String template = path.equals(STOPPAGES) || path.equals(RESOURCES) ? path
                : path.endsWith("/work-plan") ? ORDERS + "/{orderId}/work-plan"
                : path.contains("/operations/") ? ORDERS + "/{orderId}/work-plan/operations/{sequence}" + path.substring(path.lastIndexOf('/')) : null;
        if (template == null) return;
        var contract = path.equals(STOPPAGES) ? CONTRACT : PLANNING;
        String media = r.status() < 400 ? "application/json" : "application/problem+json";
        assertThat(r.media()).as(r.body() + "").startsWith(media);
        contract.validate(r.body(), contract.response(template, method.toLowerCase(), r.status(), media));
        if (path.equals(STOPPAGES) && r.status() == 200) assertThat(semanticErrors(r.body())).as(r.body().toString()).isEmpty();
    }
    private Response get(String path) throws Exception { return send("GET", path, null, Map.of()); }
    private static Map<String, String> ifMatch(JsonNode step) { return step.has("ifMatch") ? Map.of("If-Match", step.get("ifMatch").asString()) : Map.of(); }
    private String operation(String alias, int sequence) { return ORDERS + "/" + id(alias) + "/work-plan/operations/" + sequence; }
    private Response assign(String alias, int sequence, String machine, String operator) throws Exception {
        return send("PUT", operation(alias, sequence) + "/assignment", "{\"machineId\":\"" + machine + "\",\"operatorId\":\"" + operator + "\"}", Map.of());
    }
    private Response complete(String alias, int sequence) throws Exception { return send("POST", operation(alias, sequence) + "/completion", "{}", Map.of()); }
    private String event(ObjectNode event) {
        try { return facts.apply(reader.readMachine(Events.bytes(event))).name(); }
        catch (Unprocessable | org.springframework.dao.DataAccessException e) { return e.getClass().getSimpleName(); }
    }

    // ---------------------------------------------------------------- rules the schemas cannot express

    private static JsonNode machine(String id) { return REGISTRY.valueStream().filter(m -> m.get("id").asString().equals(id)).findFirst().orElseThrow(); }
    private static List<String> semanticErrors(JsonNode list) {
        var errors = new ArrayList<String>();
        var stopped = list.get("machineStoppages").valueStream().map(s -> s.get("machineId").asString()).toList();
        if (new HashSet<>(stopped).size() != stopped.size()) errors.add("one-entry-per-machine");
        String previous = "";
        for (var s : list.get("machineStoppages")) {
            String key = Instant.parse(s.get("stoppedAt").asString()).toEpochMilli() + s.get("machineId").asString();
            if (key.compareTo(previous) < 0) errors.add("oldest-first");
            previous = key;
            if (!machine(s.get("machineId").asString()).get("name").equals(s.get("machineName"))) errors.add("registry-name");
            if (s.get("affectedOperation").isNull()) continue;
            for (var a : s.at("/affectedOperation/alternativeMachines")) {
                var m = machine(a.get("machineId").asString());
                if (stopped.contains(a.get("machineId").asString())) errors.add("alternative-available");
                if (m.get("operationCodes").valueStream().noneMatch(c -> c.equals(s.at("/affectedOperation/operationCode")))) errors.add("alternative-compatible");
                if (!m.get("name").equals(a.get("machineName"))) errors.add("registry-name");
            }
        }
        return errors;
    }

    @Test
    void validatorAndSemanticChecksAcceptTheExamplesAndRejectTheCounterexamples() {
        for (var c : DATA.get("validationCounterexamples")) {
            assertThat(CONTRACT.errors(c.get("value"), CONTRACT.component(c.get("schema").asString()))).as(c.get("id").asString()).isNotEmpty();
        }
        for (var c : DATA.get("semanticCounterexamples")) assertThat(semanticErrors(c.get("value"))).as(c.get("id").asString()).contains(c.get("rule").asString());
        for (String name : List.of("noStoppages", "stoppedWithAlternatives", "stoppedWithoutAlternatives")) {
            CONTRACT.validate(DATA.at("/examples/" + name), CONTRACT.component("MachineStoppages"));
            assertThat(semanticErrors(DATA.at("/examples/" + name))).as(name).isEmpty();
        }
    }

    // ---------------------------------------------------------------- dataset scenarios

    /** Everything a command or an event could change, except the inbox. */
    private Map<String, Object> dump(boolean projection) {
        var all = new LinkedHashMap<String, Object>();
        for (String t : List.of("work_plan_operations", "work_plan_assignments", "work_plan_completions", "outbox_events", "material_attempts", "work_orders")) all.put(t, jdbc.queryForList("SELECT t::text FROM " + t + " t ORDER BY 1"));
        if (projection) all.put("machine_states", jdbc.queryForList("SELECT t::text FROM machine_states t ORDER BY 1"));
        return all;
    }

    @ParameterizedTest
    @ValueSource(strings = {"stopped-machine-replanning", "restoration-without-replanning", "no-alternatives", "version-check"})
    void scenario(String id) throws Exception {
        var scenario = DATA.get("scenarios").valueStream().filter(s -> s.get("id").asString().equals(id)).findFirst().orElseThrow();
        for (var step : scenario.get("steps")) {
            String action = step.get("action").asString(), label = id + " passo " + step.get("n") + " " + action;
            var expect = step.get("expect");
            boolean event = action.startsWith("machine");
            var before = dump(!event);
            if (event) {
                String machine = step.get("machineId").asString(); int number = step.get("stoppageNumber").asInt();
                assertThat(event(action.equals("machineStopped") ? Events.stopped(machine, number, step.get("reason").asString()) : Events.restored(machine, number)))
                        .as(label).isEqualTo(expect.get("result").asString());
                assertThat(dump(false)).as(label + ": commesse, piano e completamenti invariati").isEqualTo(before);
                continue;
            }
            String order = step.path("order").asString(""); int sequence = step.path("sequence").asInt(0);
            var r = switch (action) {
                case "getMachineStoppages" -> get(STOPPAGES);
                case "getMachine" -> get(RESOURCES);
                case "getOperation" -> get(ORDERS + "/" + id(order) + "/work-plan");
                case "assign" -> send("PUT", operation(order, sequence) + "/assignment", step.get("body").toString(), ifMatch(step));
                case "completeOperation" -> send("POST", operation(order, sequence) + "/completion", "{}", ifMatch(step));
                case "releaseReservation" -> send("PUT", ORDERS + "/" + id(order) + "/material-reservations/" + requests.get(order) + "/release", "{}", Map.of());
                default -> throw new AssertionError(label);
            };
            assertThat(r.status()).as(label + " " + r.body()).isEqualTo(expect.get("http").asInt());
            if (action.startsWith("get") || r.status() >= 400) assertThat(dump(true)).as(label + ": database invariato").isEqualTo(before);
            var body = action.equals("getMachine") ? r.body().get("machines").valueStream().filter(m -> m.get("id").equals(step.get("machineId"))).findFirst().orElseThrow()
                    : action.equals("getOperation") ? r.body().at("/operations/" + (sequence - 1)) : r.body();
            for (String field : List.of("code", "status", "version", "availability")) if (expect.has(field)) assertThat(body.get(field)).as(label + " " + field).isEqualTo(expect.get(field));
            if (expect.has("currentAssignment")) holder(label, body.get("currentAssignment"), expect.get("currentAssignment"));
            if (expect.has("machineStoppages")) stoppages(label, body.get("machineStoppages"), expect.get("machineStoppages"));
        }
    }
    private void holder(String label, JsonNode actual, JsonNode expected) {
        assertThat(actual.isNull()).as(label).isEqualTo(expected.isNull());
        if (expected.isNull()) return;
        assertThat(actual.get("workOrderId").asString()).as(label).isEqualTo(id(expected.get("order").asString()));
        assertThat(actual.get("sequence")).as(label).isEqualTo(expected.get("sequence"));
    }
    private void stoppages(String label, JsonNode actual, JsonNode expected) {
        assertThat(actual.valueStream().map(s -> s.get("machineId")).toList()).as(label).isEqualTo(expected.valueStream().map(s -> s.get("machineId")).toList());
        for (int i = 0; i < expected.size(); i++) {
            var affected = actual.get(i).get("affectedOperation"); var wanted = expected.get(i).get("affectedOperation");
            holder(label, affected, wanted);
            if (wanted.isNull()) continue;
            assertThat(affected.get("workOrderCode")).isEqualTo(orders.get(wanted.get("order").asString()).get("code"));
            for (String field : List.of("operationVersion", "operatorId")) assertThat(affected.get(field)).as(label).isEqualTo(wanted.get(field));
            assertThat(affected.get("alternativeMachines").valueStream().map(m -> m.get("machineId")).toList()).as(label).isEqualTo(wanted.get("alternativeMachines").valueStream().toList());
        }
    }

    @Test
    void theAffectedOperationComesFromOneSnapshot() throws Exception {
        assertThat(assign("PF026", 1, SAW, "OP-02").status()).isEqualTo(200);
        assertThat(event(Events.stopped(SAW, 1, "BREAKDOWN"))).isEqualTo("APPLIED");
        // Between the two queries of the read the machine is restored and its operation completed.
        var done = new AtomicBoolean();
        StatementPause.arm("work_order_operations o ON", 0, () -> {
            // On another thread, as the listener: here the transaction of the read is open.
            try {
                done.set(CompletableFuture.supplyAsync(() -> event(Events.restored(SAW, 1))).get(10, TimeUnit.SECONDS).equals("APPLIED") && complete("PF026", 1).status() == 200);
            } catch (Exception e) { throw new IllegalStateException(e); }
        });
        var list = get(STOPPAGES).body().get("machineStoppages");
        assertThat(done).isTrue();
        assertThat(list).hasSize(1);
        assertThat(list.get(0).at("/affectedOperation/operationVersion").asInt()).isEqualTo(1);
        assertThat(get(STOPPAGES).body().get("machineStoppages")).isEmpty();
    }

    // ---------------------------------------------------------------- races between an event and a command

    private void setUpRace(boolean completion, boolean rowPresent) throws Exception {
        clean(); StatementPause.disarm();
        // The assignment of the setup creates the row: without it the completion meets a missing one, as after the upgrade of a populated database.
        if (completion) { assertThat(assign("PF026", 1, SAW, "OP-02").status()).isEqualTo(200); jdbc.execute("DELETE FROM machine_states"); }
        if (rowPresent) jdbc.update("INSERT INTO machine_states (machine_id, version) VALUES (?,0)", SAW);
    }
    private Overlap<String> race(boolean completion, boolean eventFirst) throws Exception {
        Callable<String> event = () -> event(Events.stopped(SAW, 1, "BREAKDOWN"));
        Callable<String> command = () -> (completion ? complete("PF026", 1) : assign("PF026", 1, SAW, "OP-02")).outcome();
        return eventFirst ? Overlap.of("update machine_states", event, command)
                : Overlap.of(completion ? "insert into work_plan_completions" : "insert into work_plan_operations", command, event);
    }
    private int count(String table) { return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class); }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void aStoppageAndACommandAreDecidedOneAtATime(boolean completion) throws Exception {
        for (boolean rowPresent : new boolean[] {false, true}) {
            String label = (completion ? "completamento" : "assegnazione") + (rowPresent ? ", riga presente" : ", riga assente");
            setUpRace(completion, rowPresent);
            assertThat(race(completion, true)).as(label + ", prima il fermo").isEqualTo(new Overlap<>("APPLIED", "409 MACHINE_STOPPED", true));
            assertThat(count("work_plan_completions") + count("outbox_events")).as("nessun completamento").isZero();
            assertThat(count("work_plan_assignments")).isEqualTo(completion ? 1 : 0);

            setUpRace(completion, rowPresent);
            assertThat(race(completion, false)).as(label + ", prima il comando").isEqualTo(new Overlap<>("200", "APPLIED", true));
            assertThat(count("outbox_events")).isEqualTo(completion ? 1 : 0);
            // An assignment accepted before the stoppage is affected at once; a completed operation is not.
            var affected = get(STOPPAGES).body().at("/machineStoppages/0/affectedOperation");
            holder(label, affected, completion ? Events.MAPPER.nullNode() : Events.MAPPER.readTree("{\"order\":\"PF026\",\"sequence\":1}"));
        }
    }

    /** Without FOR SHARE neither waits for the other: the command decides on a state that is changing. */
    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void withoutTheSharedLockTheRacesFail(boolean completion) throws Exception {
        for (boolean eventFirst : new boolean[] {true, false}) {
            setUpRace(completion, true);
            StatementPause.rewrite(sql -> sql.replace(" FOR SHARE", ""));
            assertThat(race(completion, eventFirst)).isEqualTo(eventFirst ? new Overlap<>("APPLIED", "200", false) : new Overlap<>("200", "APPLIED", false));
        }
    }

    /** With the lock but without creating the missing row, a command and the first stoppage of the machine do not see each other. */
    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void withoutTheNeutralRowTheFirstStoppageIsNotSeen(boolean completion) throws Exception {
        setUpRace(completion, false);
        var command = new AtomicBoolean(true);
        // The command comes first: its INSERT does nothing and its locking read finds no row, which means available.
        StatementPause.rewrite(sql -> sql.startsWith("INSERT INTO machine_states") && command.getAndSet(false) ? "INSERT INTO machine_states (machine_id, version) SELECT CAST(? AS varchar), 0 WHERE false"
                : sql.contains(" FOR SHARE") ? "SELECT CAST(? AS varchar) AS machine_id, CAST(0 AS bigint) AS version, CAST(NULL AS uuid) AS stoppage_id, CAST(NULL AS varchar) AS reason, "
                + "CAST(NULL AS timestamptz) AS stopped_at, CAST(NULL AS timestamptz) AS restored_at" : sql);
        assertThat(race(completion, false)).isEqualTo(new Overlap<>("200", "APPLIED", false));
    }

    /** With a missing row the second command waits for the first; the partial unique index still decides the machine. */
    @Test
    void twoCommandsOnTheSameMachineStillEndWithOneWinner() throws Exception {
        for (boolean rowPresent : new boolean[] {false, true}) {
            clean(); StatementPause.disarm();
            if (rowPresent) jdbc.execute("INSERT INTO machine_states (machine_id, version) VALUES ('MC-CNC-01',0)");
            assertThat(Overlap.of("insert into work_plan_operations", () -> assign("PF026", 1, "MC-CNC-01", "OP-02").outcome(), () -> assign("PFD005", 1, "MC-CNC-01", "OP-04").outcome()))
                    .as(rowPresent ? "riga presente" : "riga assente").isEqualTo(rowPresent ? new Overlap<>("409 MACHINE_BUSY", "200", false) : new Overlap<>("200", "409 MACHINE_BUSY", true));
            assertThat(jdbc.queryForObject("SELECT count(*) FROM work_plan_operations WHERE status='ASSIGNED'", Integer.class)).isEqualTo(1);
        }
    }

    // ---------------------------------------------------------------- optional version check

    private static final String TO_SAW_02 = "{\"machineId\":\"MC-SAW-02\",\"operatorId\":\"OP-02\"}", TO_CNC_01 = "{\"machineId\":\"MC-CNC-01\",\"operatorId\":\"OP-02\"}";

    private Overlap<String> sameVersion(boolean firstToSaw) throws Exception {
        clean(); StatementPause.disarm();
        assertThat(assign("PF026", 1, SAW, "OP-02").status()).isEqualTo(200);
        return sameVersionRace(firstToSaw ? TO_SAW_02 : TO_CNC_01, firstToSaw ? TO_CNC_01 : TO_SAW_02);
    }
    private Overlap<String> sameVersionRace(String first, String second) throws Exception {
        String path = operation("PF026", 1) + "/assignment"; var version = Map.of("If-Match", "\"1\"");
        return Overlap.of("insert into work_plan_assignments", () -> send("PUT", path, first, version).outcome(), () -> send("PUT", path, second, version).outcome());
    }

    @Test
    void onlyOneOfTwoDecisionsOnTheSameVersionIsRecorded() throws Exception {
        for (boolean firstToSaw : new boolean[] {true, false}) {
            assertThat(sameVersion(firstToSaw)).isEqualTo(new Overlap<>("200", "412 OPERATION_CHANGED", true));
            assertThat(jdbc.queryForList("SELECT machine_id FROM work_plan_assignments ORDER BY operation_version", String.class)).containsExactly(SAW, firstToSaw ? "MC-SAW-02" : "MC-CNC-01");
        }
    }

    /** The comparison alone is not enough: without the lock of the order both decide on version 1. */
    @Test
    void withoutTheOrderLockBothDecisionsPassTheVersionCheck() throws Exception {
        assertThat(assign("PF026", 1, SAW, "OP-02").status()).isEqualTo(200);
        StatementPause.rewrite(sql -> sql.replaceAll("(?i) for (no key )?update( of \\w+)?", ""));
        var race = sameVersionRace(TO_SAW_02, TO_CNC_01);
        assertThat(race).isNotEqualTo(new Overlap<>("200", "412 OPERATION_CHANGED", true));
        assertThat(List.of(race.first(), race.second())).doesNotContain("412 OPERATION_CHANGED");
    }

    @Test
    void onlyOneQuotedVersionIsAccepted() throws Exception {
        assertThat(assign("PF026", 1, SAW, "OP-02").status()).isEqualTo(200);
        var before = dump(true);
        var invalid = new ArrayList<List<String>>();
        for (String v : List.of("*", "1", "W/\"1\"", "w/\"1\"", "\"1\", \"2\"", "\"1\",\"1\"", "\"01\"", "\"-1\"", "\"+1\"", "\" 1\"", "\"1.0\"", "\"\"", "\"1", "1\"", "'1'", "\"abc\"", "",
                "\"9223372036854775808\"", "\"9999999999999999999\"", "\"10000000000000000000\"")) invalid.add(List.of(v));
        invalid.add(List.of("\"1\"", "\"1\"")); invalid.add(List.of("\"1\"", "\"2\"")); invalid.add(List.of("\"1\"", ""));
        for (var values : invalid) {
            assertThat(withVersions("PUT", operation("PF026", 1) + "/assignment", TO_SAW_02, values)).as("" + values).isEqualTo("400 VALIDATION_ERROR");
            assertThat(withVersions("POST", operation("PF026", 1) + "/completion", "{}", values)).as("" + values).isEqualTo("400 VALIDATION_ERROR");
            // The form comes before every outcome of the domain, the unknown order included.
            assertThat(withVersions("POST", ORDERS + "/" + UUID.randomUUID() + "/work-plan/operations/1/completion", "{}", values)).as("" + values).isEqualTo("400 VALIDATION_ERROR");
        }
        assertThat(withVersions("PUT", operation("PF026", 1) + "/assignment", TO_SAW_02, List.of("\"9223372036854775807\""))).isEqualTo("412 OPERATION_CHANGED");
        assertThat(withVersions("PUT", operation("PF026", 3) + "/assignment", TO_SAW_02, List.of("\"7\""))).isEqualTo("404 OPERATION_NOT_FOUND");
        // An operation without rows has version 0: 412 comes before the checks on materials and resources.
        assertThat(withVersions("PUT", operation("PFD005", 1) + "/assignment", "{\"machineId\":\"MC-XXX-99\",\"operatorId\":\"OP-04\"}", List.of("\"3\""))).isEqualTo("412 OPERATION_CHANGED");
        assertThat(withVersions("PUT", operation("PFD005", 1) + "/assignment", "{\"machineId\":\"MC-XXX-99\",\"operatorId\":\"OP-04\"}", List.of("\"0\""))).isEqualTo("422 MACHINE_NOT_FOUND");
        assertThat(dump(true)).isEqualTo(before);
    }
    /** Sent as they are, one header line for each value, and no ETag in the answer. */
    private String withVersions(String method, String path, String body, List<String> values) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15)).method(method, HttpRequest.BodyPublishers.ofString(body))
                .header("Authorization", "Bearer " + Tokens.withRole("production")).header("Content-Type", "application/json");
        values.forEach(v -> request.header("If-Match", v));
        var r = CLIENT.send(request.build(), HttpResponse.BodyHandlers.ofString());
        assertThat(r.headers().firstValue("ETag")).isEmpty();
        var response = new Response(r.statusCode(), Events.MAPPER.readTree(r.body()), r.headers().firstValue("Content-Type").orElse(""));
        conforms(method, path, response);
        return response.outcome();
    }

    @Test
    void aMachineHeldByAnotherTransactionIsATechnicalErrorWithRollback() throws Exception {
        jdbc.update("INSERT INTO machine_states (machine_id, version) VALUES (?,0)", SAW);
        try (var c = PlanningDatabase.app("production")) {
            c.setAutoCommit(false);
            try (var s = c.createStatement()) { s.execute("SELECT 1 FROM machine_states WHERE machine_id='MC-SAW-01' FOR UPDATE"); }
            assertThat(assign("PF026", 1, SAW, "OP-02").outcome()).isEqualTo("503 DATABASE_UNAVAILABLE");
            assertThat(event(Events.stopped(SAW, 1, "BREAKDOWN"))).as("il consumatore ritenta").isNotIn("APPLIED", "Unprocessable");
            // Other machines are not involved.
            assertThat(assign("PF026", 1, "MC-SAW-02", "OP-02").status()).isEqualTo(200);
            c.rollback();
        }
        assertThat(count("inbox_events")).isZero();
        assertThat(event(Events.stopped(SAW, 1, "BREAKDOWN"))).isEqualTo("APPLIED");
    }

    // ---------------------------------------------------------------- permissions and failures

    @Test
    void onlyProductionReadsTheStoppedMachines() throws Exception {
        for (String token : List.of("", "Bearer not-a-jwt", "Bearer " + Tokens.expired(), "Bearer " + Tokens.forAudience("protoforge-maintenance"), "Bearer " + Tokens.signedByAnother())) {
            assertThat(send("GET", STOPPAGES, null, Map.of("Authorization", token)).status()).isEqualTo(401);
        }
        for (String role : List.of("maintenance", "quality", "viewer")) {
            assertThat(send("GET", STOPPAGES, null, Map.of("Authorization", "Bearer " + Tokens.withRole(role))).status()).as(role).isEqualTo(403);
        }
        for (String method : List.of("PUT", "POST", "DELETE")) assertThat(send(method, STOPPAGES, "{}", Map.of()).status()).as(method).isEqualTo(403);
        assertThat(get(STOPPAGES).body()).isEqualTo(DATA.at("/examples/noStoppages"));
    }

    @Test
    void aDatabaseOutageIsBounded() throws Exception {
        var docker = PlanningDatabase.POSTGRES.getDockerClient();
        docker.pauseContainerCmd(PlanningDatabase.POSTGRES.getContainerId()).exec();
        try {
            long start = System.nanoTime();
            var r = get(STOPPAGES);
            assertThat(r.status()).isEqualTo(503);
            assertThat(r.body()).isEqualTo(DATA.at("/examples/problems/DATABASE_UNAVAILABLE"));
            assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(10));
        } finally { docker.unpauseContainerCmd(PlanningDatabase.POSTGRES.getContainerId()).exec(); }
        assertThat(get(STOPPAGES).status()).isEqualTo(200);
    }
}
