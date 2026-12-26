package it.protoforge.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.*;
import java.util.concurrent.*;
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
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.core.json.JsonWriteFeature;
import tools.jackson.databind.JsonNode;

/**
 * TSK-12 over HTTP with the real JWT decoder and PostgreSQL: scenarios and races of the Maintenance dataset, permissions,
 * validation and failures. Every response is validated against the OpenAPI and the rules it cannot express.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(StoppageApiTests.Time.class)
class StoppageApiTests {
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static final String MACHINES = "/api/maintenance/machines", SAW = "MC-SAW-01";
    private static final ContractSchema CONTRACT = new ContractSchema(Events.read("contracts/maintenance/maintenance-v1.openapi.json"));
    private static final JsonNode DATA = Events.read("contracts/maintenance/maintenance-demo-data.json");
    private static final JsonNode REGISTRY = Events.read("contracts/work-planning/work-planning-demo-data.json").get("machines");
    private static final String STOP = DATA.at("/examples/stoppageCommand").toString(), PLANNED = DATA.at("/examples/plannedCommand").toString(),
            RESTORE = DATA.at("/examples/restorationCommand").toString();

    /** The clock of the service, which a test can move. */
    static final class MovableClock extends Clock {
        volatile Duration offset = Duration.ZERO;
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return Instant.now().plus(offset); }
    }
    @TestConfiguration
    static class Time { @Bean @Primary MovableClock movableClock() { return new MovableClock(); } }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) { MaintenanceDatabase.register(registry); Tokens.register(registry); }

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired MovableClock clock;

    @BeforeEach void isolate() { StatementHook.clear(); clock.offset = Duration.ZERO; MaintenanceDatabase.clear(jdbc); }
    @AfterEach void disarm() { StatementHook.clear(); }

    // ---------------------------------------------------------------- HTTP

    record Response(int status, JsonNode body, String media) {
        String code() { return body == null || !body.has("code") ? null : body.get("code").asString(); }
        /** The outcome as the dataset writes it. */
        String outcome() { return code() == null ? String.valueOf(status) : status + " " + code(); }
    }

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
    private Response get(String path) throws Exception { return send("GET", path, null, Tokens.withRole("maintenance"), null); }
    private Response put(String path, String body) throws Exception { return send("PUT", path, body, Tokens.withRole("maintenance"), "application/json"); }
    private static String history(String machine) { return MACHINES + "/" + machine + "/stoppages"; }
    private static String stoppage(String machine, Object number) { return history(machine) + "/" + number; }
    private static String restoration(String machine, Object number) { return stoppage(machine, number) + "/restoration"; }

    private static void conforms(String method, String path, Response r) {
        if (r.status() == 401 || r.status() == 403) return;
        String template = path.equals(MACHINES) ? MACHINES : MACHINES + "/{machineId}/stoppages"
                + (path.endsWith("/stoppages") ? "" : path.endsWith("/restoration") ? "/{number}/restoration" : "/{number}");
        String media = r.status() < 400 ? "application/json" : "application/problem+json";
        assertThat(r.media()).as(r.body() + "").startsWith(media);
        CONTRACT.validate(r.body(), CONTRACT.response(template, method.toLowerCase(), r.status(), media));
        if (r.status() >= 400) assertThat(r.body().toString()).doesNotContain("SQL", "jdbc", "Exception", "hibernate", "at it.");
        else assertThat(semanticErrors(r.body())).as(r.body().toString()).isEmpty();
    }
    private static void problem(Response r, int status, String code) {
        assertThat(r.outcome()).as(r.body() + "").isEqualTo(status + " " + code);
        assertThat(r.body().get("title")).isEqualTo(DATA.at("/examples/problems/" + code + "/title"));
    }

    // ---------------------------------------------------------------- rules the schemas cannot express

    private static boolean storable(JsonNode text) {
        return text.asString().codePoints().noneMatch(c -> c == 0 || (c >= 0xD800 && c <= 0xDFFF));
    }
    private static void stoppageErrors(JsonNode s, List<String> errors) {
        var restoration = s.get("restoration");
        if (!storable(s.get("description"))) errors.add("text");
        if (restoration.isNull()) return;
        if (!storable(restoration.get("workPerformed"))) errors.add("text");
        if (Instant.parse(restoration.get("restoredAt").asString()).isBefore(Instant.parse(s.get("stoppedAt").asString()))) errors.add("instants");
    }
    private static void nameErrors(JsonNode v, List<String> errors) {
        for (var m : REGISTRY) if (m.get("id").equals(v.get("machineId")) && m.get("name").equals(v.get("machineName"))) return;
        errors.add("registry");
    }
    private static List<String> semanticErrors(JsonNode v) {
        var errors = new ArrayList<String>();
        if (v.has("machines")) {
            if (!v.get("machines").valueStream().map(m -> m.get("machineId")).toList().equals(REGISTRY.valueStream().map(m -> m.get("id")).toList())) errors.add("order");
            for (var m : v.get("machines")) errors.addAll(semanticErrors(m));
        } else if (v.has("openStoppage")) {
            nameErrors(v, errors);
            var open = v.get("openStoppage");
            if (!open.isNull()) {
                stoppageErrors(open, errors);
                if (!open.get("restoration").isNull()) errors.add("open");
                if (!open.get("machineId").equals(v.get("machineId"))) errors.add("machine");
            }
        } else if (v.has("stoppages")) {
            nameErrors(v, errors);
            var all = v.get("stoppages");
            boolean open = false;
            for (int i = 0; i < all.size(); i++) {
                var s = all.get(i);
                stoppageErrors(s, errors);
                if (open) errors.add("only the last can be open");
                open = s.get("restoration").isNull();
                if (s.get("number").asInt() != i + 1) errors.add("numbers");
                if (!s.get("machineId").equals(v.get("machineId"))) errors.add("machine");
            }
            if (open != v.get("status").asString().equals("STOPPED")) errors.add("status");
            if (open ? !v.get("nextStoppageNumber").isNull() : v.get("nextStoppageNumber").asInt() != all.size() + 1) errors.add("next");
        } else if (v.has("stoppageId")) stoppageErrors(v, errors);
        else for (String text : List.of("description", "workPerformed")) if (v.has(text) && !storable(v.get(text))) errors.add("text");
        return errors;
    }

    @Test
    void validatorAndSemanticChecksAcceptTheExamplesAndRejectTheCounterexamples() throws Exception {
        for (var c : DATA.get("validationCounterexamples")) {
            assertThat(CONTRACT.errors(c.get("value"), CONTRACT.component(c.get("schema").asString()))).as(c.get("id").asString()).isNotEmpty();
        }
        for (var c : DATA.get("semanticCounterexamples")) {
            assertThat(CONTRACT.errors(c.get("value"), CONTRACT.component(c.get("schema").asString()))).as("valido per lo schema: " + c.get("id").asString()).isEmpty();
            assertThat(semanticErrors(c.get("value"))).as(c.get("id").asString()).isNotEmpty();
        }
        for (var example : Map.of("machinesInitial", "Machines", "machinesWithStoppage", "Machines", "historyEmpty", "StoppageHistory",
                "historyRestored", "StoppageHistory", "historySecondOpen", "StoppageHistory", "stoppageOpen", "Stoppage", "stoppageRestored", "Stoppage",
                "stoppageCommand", "StoppageCommand", "plannedCommand", "StoppageCommand", "restorationCommand", "RestorationCommand").entrySet()) {
            var value = DATA.at("/examples/" + example.getKey());
            CONTRACT.validate(value, CONTRACT.component(example.getValue()));
            assertThat(semanticErrors(value)).as(example.getKey()).isEmpty();
        }
        assertThat(get(MACHINES).body()).isEqualTo(DATA.at("/examples/machinesInitial"));
        // The packaged registry is the contract dataset itself.
        assertThat(Files.readAllBytes(Path.of("target/classes/demo/work-planning-demo-data.json")))
                .isEqualTo(Files.readAllBytes(ContractSchema.ROOT.resolve("contracts/work-planning/work-planning-demo-data.json")));
    }

    // ---------------------------------------------------------------- dataset scenarios

    private int outbox() { return jdbc.queryForObject("SELECT count(*) FROM outbox_events", Integer.class); }
    private List<Object> dump() {
        var all = new ArrayList<Object>();
        for (String t : List.of("machines", "stoppages", "outbox_events")) all.add(jdbc.queryForList("SELECT * FROM " + t + " ORDER BY 1"));
        return all;
    }
    private Response command(JsonNode step) throws Exception {
        String machine = step.get("machineId").asString(); int number = step.get("number").asInt();
        return put(step.get("action").asString().equals("recordStoppage") ? stoppage(machine, number) : restoration(machine, number), step.get("body").toString());
    }

    @ParameterizedTest
    @ValueSource(strings = {"stoppage-lifecycle", "stoppage-idempotency-and-conflicts", "restoration-idempotency-and-conflicts", "unknown-machine-and-validation"})
    void scenario(String id) throws Exception {
        var scenario = DATA.get("scenarios").valueStream().filter(s -> s.get("id").asString().equals(id)).findFirst().orElseThrow();
        var recorded = new HashMap<String, JsonNode>();
        for (var step : scenario.get("steps")) {
            String label = id + " passo " + step.get("n").asInt() + " " + step.get("action").asString();
            var expect = step.get("expect");
            var before = dump(); int rows = outbox();
            var r = switch (step.get("action").asString()) {
                case "listMachines" -> get(MACHINES);
                case "getHistory" -> get(history(step.get("machineId").asString()));
                default -> command(step);
            };
            var body = r.body();
            assertThat(r.status()).as(label + " " + body).isEqualTo(expect.get("http").asInt());
            for (String field : List.of("code", "expectedStoppageNumber", "status", "nextStoppageNumber")) {
                if (expect.has(field)) assertThat(body.get(field)).as(label + " " + field).isEqualTo(expect.get(field));
            }
            if (expect.has("restored")) {
                assertThat(!body.get("restoration").isNull()).as(label).isEqualTo(expect.get("restored").asBoolean());
                assertThat(body.get("number")).isEqualTo(step.get("number"));
                for (String field : step.get("body").propertyNames()) {
                    assertThat(field.equals("workPerformed") ? body.at("/restoration/workPerformed") : body.get(field)).as(label).isEqualTo(step.get("body").get(field));
                }
                // The record keeps its identity and its instants in every later answer.
                String key = step.get("machineId").asString() + step.get("number");
                var known = recorded.put(key, body);
                if (known != null) for (String field : List.of("stoppageId", "stoppedAt", "reason", "description")) assertThat(body.get(field)).as(label).isEqualTo(known.get(field));
            }
            if (expect.has("machines")) {
                for (int i = 0; i < expect.get("machines").size(); i++) for (String field : expect.get("machines").get(i).propertyNames()) {
                    assertThat(body.get("machines").get(i).get(field)).as(label + " " + i + " " + field).isEqualTo(expect.get("machines").get(i).get(field));
                }
            }
            if (expect.has("stoppages")) {
                assertThat(body.get("stoppages").valueStream().map(s -> s.get("number") + " " + !s.get("restoration").isNull()).toList()).as(label)
                        .isEqualTo(expect.get("stoppages").valueStream().map(s -> s.get("number") + " " + s.get("restored")).toList());
            }
            if (expect.has("outboxRowsAdded")) assertThat(outbox() - rows).as(label).isEqualTo(expect.get("outboxRowsAdded").asInt());
            if (r.status() != 201) assertThat(dump()).as(label + " database invariato").isEqualTo(before);
        }
    }

    @Test
    void theServerAssignsInstantsAndARestorationNeverPrecedesItsStoppage() throws Exception {
        var before = Instant.now().minusMillis(1);
        var stopped = put(stoppage(SAW, 1), STOP).body();
        assertThat(Instant.parse(stopped.get("stoppedAt").asString())).isBetween(before, Instant.now().plusMillis(1));
        clock.offset = Duration.ofHours(-1);
        var restored = put(restoration(SAW, 1), RESTORE).body();
        assertThat(restored.at("/restoration/restoredAt")).isEqualTo(stopped.get("stoppedAt"));
        assertThat(jdbc.queryForObject("SELECT body FROM outbox_events ORDER BY id DESC LIMIT 1", String.class)).contains("\"occurredAt\":" + stopped.get("stoppedAt"));
    }

    @Test
    void aStoppageRollsBackWhenTheOutboxCannotBeWritten() throws Exception {
        jdbc.execute("ALTER TABLE outbox_events ADD CONSTRAINT ck_test_refused CHECK (event_type = 'none') NOT VALID");
        try {
            problem(put(stoppage(SAW, 1), STOP), 503, "DATABASE_UNAVAILABLE");
        } finally {
            jdbc.execute("ALTER TABLE outbox_events DROP CONSTRAINT ck_test_refused");
        }
        assertThat(dump()).allMatch(rows -> ((List<?>) rows).isEmpty());
        assertThat(get(MACHINES).body()).isEqualTo(DATA.at("/examples/machinesInitial"));
        assertThat(put(stoppage(SAW, 1), STOP).status()).isEqualTo(201);
        var before = dump();
        jdbc.execute("ALTER TABLE outbox_events ADD CONSTRAINT ck_test_refused CHECK (event_type = 'none') NOT VALID");
        try {
            problem(put(restoration(SAW, 1), RESTORE), 503, "DATABASE_UNAVAILABLE");
        } finally {
            jdbc.execute("ALTER TABLE outbox_events DROP CONSTRAINT ck_test_refused");
        }
        assertThat(dump()).isEqualTo(before);
    }

    // ---------------------------------------------------------------- races

    /** Outcomes in the order of the two commands, and whether the second really waited for the first. */
    record Race(String first, String second, boolean waited) {}

    /**
     * The first command stops inside its transaction, right before the given statement; the second starts then. It goes
     * on only when PostgreSQL reports the second as blocked by it, or when the second ended without waiting.
     */
    private Race race(String pausedBefore, Callable<Response> first, Callable<Response> second) throws Exception {
        var reached = new CountDownLatch(1); var resume = new CountDownLatch(1);
        StatementHook.before(pausedBefore, () -> {
            reached.countDown();
            try { assertThat(resume.await(20, TimeUnit.SECONDS)).isTrue(); } catch (InterruptedException e) { throw new IllegalStateException(e); }
        });
        try (var c = MaintenanceDatabase.connect(); var pool = Executors.newFixedThreadPool(2)) {
            try {
                var a = pool.submit(first);
                assertThat(reached.await(10, TimeUnit.SECONDS)).as("la prima transazione è aperta").isTrue();
                var b = pool.submit(second);
                long limit = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
                while (!b.isDone() && !blocked(c)) {
                    assertThat(System.nanoTime()).as("la seconda transazione attende o termina").isLessThan(limit);
                    Thread.sleep(2);
                }
                boolean waited = !b.isDone();
                resume.countDown();
                return new Race(a.get(15, TimeUnit.SECONDS).outcome(), b.get(15, TimeUnit.SECONDS).outcome(), waited);
            } finally { resume.countDown(); }
        }
    }
    private static boolean blocked(java.sql.Connection c) throws Exception {
        try (var s = c.createStatement(); var r = s.executeQuery("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND cardinality(pg_blocking_pids(pid)) > 0")) {
            r.next();
            return r.getInt(1) > 0;
        }
    }

    private JsonNode concurrency(String id) {
        return DATA.get("concurrencyScenarios").valueStream().filter(s -> s.get("id").asString().equals(id)).findFirst().orElseThrow();
    }
    /** Runs a race of the dataset; the commands start in the given order, the outcomes are in the order of the dataset. */
    private Race concurrent(String id, boolean swapped, boolean rowPresent) throws Exception {
        var scenario = concurrency(id);
        for (var step : scenario.get("setupSteps")) assertThat(command(step).status()).isEqualTo(201);
        if (rowPresent) jdbc.update("INSERT INTO machines VALUES (?) ON CONFLICT DO NOTHING", SAW);
        var one = scenario.get("parallel").get(swapped ? 1 : 0); var two = scenario.get("parallel").get(swapped ? 0 : 1);
        // Before its write the first command has read the state; a refused one never writes, so it stops before reading.
        boolean refused = one.get("action").asString().equals("recordStoppage") && !scenario.get("setupSteps").isEmpty();
        String statement = refused ? "from stoppages" : one.get("action").asString().equals("recordStoppage") ? "insert into stoppages" : "update stoppages";
        var race = race(statement, () -> command(one), () -> command(two));
        return swapped ? new Race(race.second(), race.first(), race.waited()) : race;
    }
    private static List<String> allowed(JsonNode scenario) {
        return scenario.at("/expect/oneOf").valueStream().map(pair -> pair.valueStream().map(o -> o.has("code") ? o.get("http") + " " + o.get("code").asString() : o.get("http").toString()).toList().toString()).toList();
    }
    /** What each order must give: the second command waits for the first and decides on what that one saved. */
    private static String expected(String id, boolean swapped) {
        return switch (id) {
            case "same-stoppage-same-content", "same-restoration" -> swapped ? "[200, 201]" : "[201, 200]";
            case "two-different-stoppages" -> swapped ? "[409 STOPPAGE_CONFLICT, 201]" : "[201, 409 STOPPAGE_CONFLICT]";
            default -> swapped ? "[201, 409 MACHINE_ALREADY_STOPPED]" : "[201, 201]";
        };
    }

    @ParameterizedTest
    @ValueSource(strings = {"same-stoppage-same-content", "two-different-stoppages", "restoration-and-next-stoppage", "same-restoration"})
    void overlappingCommandsAreDecidedOneAtATimeInBothOrders(String id) throws Exception {
        for (boolean swapped : new boolean[] {false, true}) for (boolean rowPresent : new boolean[] {false, true}) {
            isolate();
            var race = concurrent(id, swapped, rowPresent);
            String label = id + (swapped ? " invertita" : "") + (rowPresent ? ", riga presente" : ", riga assente"), outcome = List.of(race.first(), race.second()).toString();
            assertThat(race.waited()).as(label + ": la seconda ha atteso la prima").isTrue();
            assertThat(outcome).as(label).isEqualTo(expected(id, swapped)).isIn(allowed(concurrency(id)));
            assertThat(jdbc.queryForObject("SELECT count(*) FROM stoppages WHERE restored_at IS NULL", Integer.class)).isLessThanOrEqualTo(1);
            int recorded = jdbc.queryForObject("SELECT count(*) + count(restored_at) FROM stoppages", Integer.class);
            assertThat(outbox()).as("un evento per ogni registrazione").isEqualTo(recorded);
            get(history(SAW));
        }
    }

    /** The same races without FOR UPDATE give another outcome: the previous test really depends on the lock. */
    @ParameterizedTest
    @ValueSource(strings = {"same-stoppage-same-content", "two-different-stoppages", "restoration-and-next-stoppage", "same-restoration"})
    void withoutTheLockTheRacesFail(String id) throws Exception {
        for (boolean swapped : new boolean[] {false, true}) {
            isolate();
            StatementHook.rewrite(sql -> sql.replace(" FOR UPDATE", ""));
            var race = concurrent(id, swapped, true);
            assertThat(race.waited()).as(id).isFalse();
            assertThat(List.of(race.first(), race.second()).toString()).as(id).isNotEqualTo(expected(id, swapped));
            // The constraints are the second barrier: the answer is wrong, the data are not.
            assertThat(jdbc.queryForObject("SELECT count(*) FROM stoppages WHERE restored_at IS NULL", Integer.class)).isLessThanOrEqualTo(1);
        }
    }

    /** Without the row created first there is nothing to lock: two first commands do not see each other. */
    @Test
    void withoutTheRowTheFirstCommandsAreNotSerialized() throws Exception {
        jdbc.execute("ALTER TABLE stoppages DROP CONSTRAINT fk_stoppage_machine");
        try {
            StatementHook.rewrite(sql -> sql.startsWith("INSERT INTO machines") ? "INSERT INTO machines (machine_id) SELECT ? WHERE false"
                    : sql.startsWith("SELECT machine_id FROM machines") ? "SELECT max(machine_id) FROM (" + sql + ") x" : sql);
            var race = concurrent("same-stoppage-same-content", false, false);
            // The second meets the first only on the unique number, when both have already decided to write.
            assertThat(List.of(race.first(), race.second()).toString()).isNotEqualTo(expected("same-stoppage-same-content", false));
        } finally {
            MaintenanceDatabase.clear(jdbc);
            jdbc.execute("ALTER TABLE stoppages ADD CONSTRAINT fk_stoppage_machine FOREIGN KEY (machine_id) REFERENCES machines (machine_id)");
        }
    }

    @Test
    void theDatabaseRefusesASecondOpenStoppageAndARepeatedNumber() throws Exception {
        assertThat(put(stoppage(SAW, 1), STOP).status()).isEqualTo(201);
        String insert = "INSERT INTO stoppages (stoppage_id, machine_id, stoppage_number, reason, description, stopped_at, work_performed, restored_at) VALUES (gen_random_uuid(), ?, ?, 'OTHER', 'x', now(), ?, ";
        assertThatThrownBy(() -> jdbc.update(insert + "NULL)", SAW, 2, null)).isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("uq_open_stoppage");
        assertThatThrownBy(() -> jdbc.update(insert + "now())", SAW, 1, "x")).isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("uq_stoppage_number");
        assertThatThrownBy(() -> jdbc.update(insert + "NULL)", SAW, 2, "x")).isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("ck_stoppage_restoration");
        // Only the partial index refuses it: without it the second open stoppage would be saved.
        jdbc.execute("DROP INDEX uq_open_stoppage");
        try { assertThat(jdbc.update(insert + "NULL)", SAW, 2, null)).isEqualTo(1); }
        finally {
            jdbc.update("DELETE FROM stoppages WHERE stoppage_number = 2");
            jdbc.execute("CREATE UNIQUE INDEX uq_open_stoppage ON stoppages (machine_id) WHERE restored_at IS NULL");
        }
    }

    @Test
    void commandsOnDifferentMachinesDoNotWaitForEachOther() throws Exception {
        var race = race("insert into stoppages", () -> put(stoppage(SAW, 1), STOP), () -> put(stoppage("MC-SAW-02", 1), STOP));
        assertThat(race).isEqualTo(new Race("201", "201", false));
    }

    // ---------------------------------------------------------------- permissions and validation

    @Test
    void permissionsPrecedeValidationAndExistence() throws Exception {
        record Route(String method, String path, String body, int domain) {}
        var routes = List.of(new Route("GET", MACHINES, null, 200), new Route("GET", history(SAW), null, 200), new Route("GET", history("MC-SAW-99"), null, 404),
                new Route("GET", history("x"), null, 400), new Route("PUT", stoppage("MC-SAW-99", 1), STOP, 404), new Route("PUT", stoppage("x", 0), "{", 400),
                new Route("PUT", restoration(SAW, 1), RESTORE, 409), new Route("PUT", restoration("MC-SAW-99", 1), RESTORE, 404), new Route("PUT", restoration("x", 0), "{", 400));
        var before = dump();
        for (var r : routes) {
            for (String token : Arrays.asList(null, "not-a-jwt", Tokens.expired(), Tokens.forAudience("protoforge-production"), Tokens.signedByAnother())) {
                assertThat(send(r.method(), r.path(), r.body(), token, "application/json").status()).as(r + "").isEqualTo(401);
            }
            for (String role : List.of("production", "quality", "viewer", "inventory")) {
                assertThat(send(r.method(), r.path(), r.body(), Tokens.withRole(role), "text/plain").status()).as(r + " " + role).isEqualTo(403);
            }
            assertThat(send(r.method(), r.path(), r.body(), Tokens.withRole("maintenance"), "application/json").status()).as(r + "").isEqualTo(r.domain());
        }
        assertThat(dump()).isEqualTo(before);
        // Anything outside the contract is denied, whatever the role.
        for (var outside : List.of(List.of("DELETE", stoppage(SAW, 1)), List.of("POST", history(SAW)), List.of("GET", stoppage(SAW, 1)), List.of("GET", "/api/production/machine-stoppages"))) {
            var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + outside.get(1))).header("Authorization", "Bearer " + Tokens.withRole("maintenance"))
                    .method(outside.get(0), HttpRequest.BodyPublishers.noBody()).build();
            assertThat(CLIENT.send(request, HttpResponse.BodyHandlers.discarding()).statusCode()).as(outside + "").isEqualTo(403);
        }
        assertThat(CLIENT.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/health")).build(), HttpResponse.BodyHandlers.ofString()).body()).isEqualTo("{\"status\":\"UP\"}");
    }

    /** Characters outside ASCII are escaped, otherwise the client would replace an unpaired surrogate with a question mark. */
    private static String escaped(JsonNode value) { return Events.MAPPER.writer().with(JsonWriteFeature.ESCAPE_NON_ASCII).writeValueAsString(value); }

    @Test
    void validationAndPrecedence() throws Exception {
        assertThat(put(stoppage("MC-SAW-02", 1), STOP).status()).isEqualTo(201);
        String stop = stoppage(SAW, 1), restore = restoration("MC-SAW-02", 1), token = Tokens.withRole("maintenance");
        var before = dump();
        int commands = 0;
        for (String list : List.of("validationCounterexamples", "semanticCounterexamples")) for (var c : DATA.get(list)) {
            String schema = c.get("schema").asString();
            if (!schema.endsWith("Command")) continue;
            problem(put(schema.equals("StoppageCommand") ? stop : restore, escaped(c.get("value"))), 400, "VALIDATION_ERROR");
            commands++;
        }
        assertThat(commands).isEqualTo(16);
        // The four cases reach the service as they are written in the dataset.
        var texts = DATA.get("semanticCounterexamples").valueStream().filter(c -> c.get("rule").asString().equals("storable-text")).map(c -> escaped(c.get("value")).toLowerCase()).toList();
        assertThat(texts).hasSize(4).allMatch(t -> t.contains("\\u0000") || t.contains("\\udc00"));
        for (String body : List.of("", "{", "null", "[]", "\"BREAKDOWN\"", "{}", "{\"reason\":1,\"description\":\"x\"}", "{\"reason\":null,\"description\":\"x\"}",
                "{\"reason\":\"breakdown\",\"description\":\"x\"}", "{\"reason\":\"OTHER\",\"description\":1}", "{\"reason\":\"OTHER\",\"description\":\"\\r\\n\"}", STOP + " x",
                // The other half of a pair, and two halves in the wrong order: some JSON tools do not even read them, so they are not in the dataset.
                "{\"reason\":\"OTHER\",\"description\":\"Lama \\ud800 rotta\"}", "{\"reason\":\"OTHER\",\"description\":\"\\ude00\\ud83d\"}")) {
            problem(put(stop, body), 400, "VALIDATION_ERROR");
        }
        for (String number : List.of("0", "01", "-1", "1.0", "1e0", "2147483648", "99999999999", "uno")) {
            problem(put(stoppage(SAW, number), STOP), 400, "VALIDATION_ERROR");
            problem(put(restoration("MC-SAW-02", number), RESTORE), 400, "VALIDATION_ERROR");
        }
        for (String machine : List.of("mc-saw-01", "-MC", "MC_SAW_01", "A".repeat(33), "MC-SAW-01%20")) {
            problem(put(stoppage(machine, 1), STOP), 400, "VALIDATION_ERROR");
            problem(put(restoration(machine, 1), RESTORE), 400, "VALIDATION_ERROR");
            problem(get(history(machine)), 400, "VALIDATION_ERROR");
        }
        // 415 before 400, also for a URL refused by the firewall; 401 and 403 before both; 400 before 404.
        String refused = stoppage("MC-SAW-01%0A", 1);
        for (String path : List.of(stoppage("x", 0), restoration("x", 0), refused)) problem(send("PUT", path, "{", token, "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE");
        problem(put(refused, STOP), 400, "VALIDATION_ERROR");
        assertThat(send("PUT", refused, STOP, null, "text/plain").status()).isEqualTo(401);
        assertThat(send("PUT", refused, STOP, Tokens.withRole("production"), "text/plain").status()).isEqualTo(403);
        problem(put(stoppage("MC-SAW-99", 1), "{}"), 400, "VALIDATION_ERROR");
        assertThat(dump()).isEqualTo(before);
    }

    /** N1 of the review of the preparation: valid pairs are one character each and are saved as they are. */
    @Test
    void textsAreCountedInCharactersAndSavedAsTheyAre() throws Exception {
        String emoji = "😀".repeat(500), spaced = "  Lama rotta\t\n ";
        problem(put(stoppage(SAW, 1), "{\"reason\":\"OTHER\",\"description\":\"" + emoji + "😀\"}"), 400, "VALIDATION_ERROR");
        var stopped = put(stoppage(SAW, 1), "{\"reason\":\"OTHER\",\"description\":\"" + emoji + "\"}");
        assertThat(stopped.status()).isEqualTo(201);
        assertThat(stopped.body().get("description").asString()).isEqualTo(emoji);
        problem(put(restoration(SAW, 1), "{\"workPerformed\":\"" + emoji + "😀\"}"), 400, "VALIDATION_ERROR");
        // The same pair written with two escapes is the same text: a repetition.
        assertThat(put(restoration(SAW, 1), "{\"workPerformed\":\"" + emoji + "\"}").status()).isEqualTo(201);
        assertThat(put(restoration(SAW, 1), "{\"workPerformed\":\"" + "\\ud83d\\ude00".repeat(500) + "\"}").status()).isEqualTo(200);
        var command = Events.MAPPER.createObjectNode().put("reason", "OTHER").put("description", spaced);
        assertThat(put(stoppage(SAW, 2), command.toString()).body().get("description").asString()).isEqualTo(spaced);
        problem(put(stoppage(SAW, 2), command.put("description", spaced.strip()).toString()), 409, "STOPPAGE_CONFLICT");
    }

    // ---------------------------------------------------------------- database failures

    @Test
    void aHeldLockIsATechnicalErrorWithRollback() throws Exception {
        try (var c = MaintenanceDatabase.connect()) {
            c.setAutoCommit(false);
            // Another transaction is recording the first stoppage of the machine and does not finish.
            try (var s = c.createStatement()) { s.execute("INSERT INTO machines VALUES ('MC-SAW-01')"); }
            long start = System.nanoTime();
            problem(put(stoppage(SAW, 1), STOP), 503, "DATABASE_UNAVAILABLE");
            assertThat(Duration.ofNanos(System.nanoTime() - start)).isBetween(Duration.ofMillis(900), Duration.ofSeconds(5));
            c.rollback();
        }
        assertThat(dump()).allMatch(rows -> ((List<?>) rows).isEmpty());
        assertThat(put(stoppage(SAW, 1), STOP).status()).isEqualTo(201);
    }

    @Test
    void aDatabaseOutageIsBoundedAndRecovers() throws Exception {
        MaintenanceDatabase.pause();
        try {
            for (Callable<Response> call : List.<Callable<Response>>of(() -> get(MACHINES), () -> get(history(SAW)), () -> put(stoppage(SAW, 1), STOP), () -> put(restoration(SAW, 1), RESTORE))) {
                long start = System.nanoTime();
                problem(call.call(), 503, "DATABASE_UNAVAILABLE");
                assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(10));
            }
        } finally {
            MaintenanceDatabase.unpause();
        }
        assertThat(get(MACHINES).body()).isEqualTo(DATA.at("/examples/machinesInitial"));
    }
}
