package it.protoforge.production;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ProductionApplicationTests {
    private static final String ISSUER = "https://issuer.example.invalid/realm";
    private static final String AUDIENCE = "protoforge-production";
    private static final RSAKey KEY = key("accepted");
    private static final HttpServer JWKS = jwks();
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static final org.testcontainers.postgresql.PostgreSQLContainer POSTGRES = database();
    @org.springframework.beans.factory.annotation.Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
    @org.springframework.beans.factory.annotation.Autowired it.protoforge.production.application.WorkOrders orders;
    @org.springframework.beans.factory.annotation.Autowired it.protoforge.production.application.MaterialReservations materials;
    @org.springframework.test.context.bean.override.mockito.MockitoSpyBean
    it.protoforge.production.infrastructure.demo.LocalPrerequisites prerequisites;
    @org.springframework.beans.factory.annotation.Autowired tools.jackson.databind.json.JsonMapper mapper;

    private static org.testcontainers.postgresql.PostgreSQLContainer database() {
        var db = new org.testcontainers.postgresql.PostgreSQLContainer("postgres:18.7")
                .withDatabaseName("postgres").withUsername("postgres_admin").withPassword("admin-test-only")
                .withEnv("PRODUCTION_DB_NAME", "production")
                .withEnv("PRODUCTION_DB_USER", "production_app")
                .withEnv("PRODUCTION_DB_PASSWORD", "production-test-only")
                .withCopyToContainer(org.testcontainers.utility.MountableFile.forHostPath("../../../infra/postgres/10-production.sh"),
                        "/docker-entrypoint-initdb.d/10-production.sh");
        db.start();
        return db;
    }

    @LocalServerPort
    int port;

    @DynamicPropertySource
    static void jwtProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> "jdbc:postgresql://" + POSTGRES.getHost() + ":"
                + POSTGRES.getMappedPort(5432) + "/production?connectTimeout=2&socketTimeout=3");
        registry.add("spring.datasource.username", () -> "production_app");
        registry.add("spring.datasource.password", () -> "production-test-only");
        registry.add("spring.security.oauth2.resourceserver.jwt.issuer-uri", () -> ISSUER);
        registry.add("spring.security.oauth2.resourceserver.jwt.jwk-set-uri",
                () -> "http://127.0.0.1:" + JWKS.getAddress().getPort() + "/jwks");
    }

    @AfterAll
    static void closeJwks() {
        JWKS.stop(0);
        POSTGRES.stop();
    }

    @Test
    void healthIsPublicAndMinimal() throws Exception {
        var response = get("/health", null);
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo("{\"status\":\"UP\"}");
        assertThat(response.headers().firstValue("Content-Type").orElse("")).startsWith("application/json");
    }

    @Test
    void missingTokenIsUnauthorized() throws Exception {
        assertThat(get("/api/production/diagnostics", null).statusCode()).isEqualTo(401);
    }

    @Test
    void malformedTokenIsUnauthorized() throws Exception {
        assertThat(get("/api/production/diagnostics", "not-a-jwt").statusCode()).isEqualTo(401);
    }

    @Test
    void validTokenWithProductionRoleSucceeds() throws Exception {
        var response = get("/api/production/diagnostics", token(claims(), KEY));
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo("{\"service\":\"production\"}");
    }

    @Test
    void validTokenWithoutProductionRoleIsForbidden() throws Exception {
        assertThat(status(claims().claim("realm_access", Map.of("roles", List.of("viewer"))), KEY)).isEqualTo(403);
    }

    @Test
    void missingRolesAreForbidden() throws Exception {
        assertThat(status(claims().claim("realm_access", null), KEY)).isEqualTo(403);
    }

    @Test
    void malformedRolesAreForbidden() throws Exception {
        assertThat(status(claims().claim("realm_access", Map.of("roles", "production")), KEY)).isEqualTo(403);
    }

    @Test
    void scopeCannotSubstituteProductionRole() throws Exception {
        assertThat(status(claims().claim("realm_access", null).claim("scope", "production ROLE_production"), KEY)).isEqualTo(403);
    }

    @Test
    void invalidSignatureIsUnauthorized() throws Exception {
        // Same kid, different RSA private key: only the signature is invalid.
        assertThat(status(claims(), key("accepted"))).isEqualTo(401);
    }

    @Test
    void expiredTokenIsUnauthorized() throws Exception {
        assertThat(status(claims().expirationTime(Date.from(Instant.now().minusSeconds(120))), KEY)).isEqualTo(401);
    }

    @Test
    void futureTokenIsUnauthorized() throws Exception {
        assertThat(status(claims().notBeforeTime(Date.from(Instant.now().plusSeconds(120))), KEY)).isEqualTo(401);
    }

    @Test
    void wrongIssuerIsUnauthorized() throws Exception {
        assertThat(status(claims().issuer("https://other.example.invalid"), KEY)).isEqualTo(401);
    }

    @Test
    void wrongAudienceIsUnauthorized() throws Exception {
        assertThat(status(claims().audience("other-service"), KEY)).isEqualTo(401);
    }

    @Test
    void missingAudienceIsUnauthorized() throws Exception {
        assertThat(status(claims().audience(List.of()), KEY)).isEqualTo(401);
    }

    @Test
    void unlistedPathsAreDeniedEvenWithRole() throws Exception {
        assertThat(get("/unlisted", null).statusCode()).isEqualTo(401);
        assertThat(get("/unlisted", token(claims(), KEY)).statusCode()).isEqualTo(403);
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/health"))
                .header("Authorization", "Bearer " + token(claims(), KEY))
                .POST(HttpRequest.BodyPublishers.noBody()).build();
        assertThat(CLIENT.send(request, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(403);
    }

    private static final String PATH = "/api/production/work-orders";

    private String body(String code) {
        return "{\"code\":\"" + code + "\",\"quantity\":20,\"specificationId\":\"SPEC-DEMO-026\","
                + "\"specificationRevision\":1,\"quoteId\":\"QUOTE-DEMO-026\"}";
    }
    private String newCode() { return "TEST-" + java.util.UUID.randomUUID().toString().substring(0, 20).toUpperCase(); }
    private HttpResponse<String> post(String body, String jwt, String media) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + PATH))
                .header("Content-Type", media).timeout(java.time.Duration.ofSeconds(12));
        if (jwt != null) request.header("Authorization", "Bearer " + jwt);
        return CLIENT.send(request.POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
    private HttpResponse<String> create(String body) throws Exception { return post(body, token(claims(), KEY), "application/json"); }
    private void problem(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        assertThat(response.headers().firstValue("Content-Type").orElse("")).startsWith("application/problem+json");
        var json=mapper.readTree(response.body());
        assertThat(json.get("status").asInt()).isEqualTo(status);
        assertThat(json.get("code").asString()).isEqualTo(code);
        assertThat(json.get("type").asString()).isEqualTo("about:blank");
        assertThat(response.body()).doesNotContain("jdbc:", "password", "SQLException", "org.hibernate");
    }
    private int count() { return jdbc.queryForObject("select count(*) from work_orders", Integer.class); }

    @Test
    void createAndReadBothExamplesAndReuseQuote() throws Exception {
        for (boolean second : List.of(false, true)) {
            String payload=body(newCode());
            if (second) payload=payload.replace(":20", ":5").replace("SPEC-DEMO-026", "SPEC-DEMO-005")
                    .replace("QUOTE-DEMO-026", "QUOTE-DEMO-005").replace("Revision\":1", "Revision\":2");
            var response=create(payload);
            assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
            var data=mapper.readTree(response.body());
            assertThat(data.get("status").asString()).isEqualTo("CREATED");
            assertThat(data.get("quantity").asInt()).isEqualTo(second ? 5 : 20);
            assertThat(data.get("specification").get("revision").asInt()).isEqualTo(second ? 2 : 1);
            assertThat(data.get("specification").get("operations").size()).isEqualTo(second ? 1 : 2);
            assertThat(data.get("quote").get("quantity").asInt()).isEqualTo(second ? 5 : 20);
            assertThat(data.get("createdAt").asString()).endsWith("Z");
            String location=response.headers().firstValue("Location").orElseThrow();
            assertThat(location).isEqualTo(PATH+"/"+data.get("id").asString());
            var read=get(location, token(claims(), KEY));
            assertThat(read.statusCode()).isEqualTo(200);
            assertThat(mapper.readTree(read.body())).isEqualTo(data);
        }
        assertThat(create(body(newCode())).statusCode()).isEqualTo(201);
    }

    @Test
    void strictValidationAndUnusableReferencesLeaveNoRows() throws Exception {
        int before=count();
        String valid=body(newCode());
        var invalid=new java.util.ArrayList<String>(List.of("{", "[]", "null", "{}",
                valid.replace("20", "0"),valid.replace("20", "-1"),valid.replace("20", "2147483648"),
                valid.replace(":20", ":20.5"),valid.replace(":20", ":\"20\""),valid.replace(":20", ":true"),
                valid.replace("Revision\":1", "Revision\":0"),valid.replace("Revision\":1", "Revision\":1.5"),
                valid.replace("Revision\":1", "Revision\":2147483648"),
                valid.replace("TEST-", "test-"),valid.replace("TEST-", " TEST-"),
                valid.replace("TEST-", "A".repeat(33)),valid.replace("SPEC-DEMO-026", "A".repeat(65)),
                valid.replace("QUOTE-DEMO-026", "quote-demo-026"),valid.replace("}", ",\"approved\":true}")));
        for (String field:List.of("code","quantity","specificationId","specificationRevision","quoteId")) {
            var node=(tools.jackson.databind.node.ObjectNode)mapper.readTree(valid);
            node.remove(field); invalid.add(mapper.writeValueAsString(node));
            node=(tools.jackson.databind.node.ObjectNode)mapper.readTree(valid);
            node.putNull(field); invalid.add(mapper.writeValueAsString(node));
        }
        for (String payload:invalid) problem(create(payload),400,"VALIDATION_ERROR");
        for (String payload:List.of(valid.replace("SPEC-DEMO-026", "UNKNOWN"),
                valid.replace("QUOTE-DEMO-026", "UNKNOWN"),valid.replace("Revision\":1", "Revision\":2"),
                valid.replace(":20", ":5"),valid.replace("QUOTE-DEMO-026", "QUOTE-DEMO-REJECTED"),
                valid.replace("SPEC-DEMO-026", "SPEC-DEMO-DRAFT").replace("QUOTE-DEMO-026", "QUOTE-DEMO-DRAFT"),
                valid.replace("QUOTE-DEMO-026", "QUOTE-DEMO-005"))) {
            problem(create(payload),422,"REFERENCE_NOT_USABLE");
        }
        assertThat(count()).isEqualTo(before);
    }

    @Test
    void identifiersAndMediaTypes() throws Exception {
        String jwt=token(claims(), KEY);
        for (String id:List.of("bad", "1-1-1-1-1")) problem(get(PATH+"/"+id,jwt),400,"VALIDATION_ERROR");
        problem(get(PATH+"/"+java.util.UUID.randomUUID(),jwt),404,"ORDER_NOT_FOUND");
        problem(post(body(newCode()),jwt,"text/plain"),415,"UNSUPPORTED_MEDIA_TYPE");
    }

    @Test
    void duplicateIncludingConcurrentRequests() throws Exception {
        String payload=body(newCode());
        assertThat(create(payload).statusCode()).isEqualTo(201);
        problem(create(payload),409,"ORDER_CODE_CONFLICT");
        String concurrent=body(newCode());
        var ready=new java.util.concurrent.CountDownLatch(2);
        var start=new java.util.concurrent.CountDownLatch(1);
        try (var pool=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            java.util.concurrent.Callable<HttpResponse<String>> task=() -> { ready.countDown(); start.await(); return create(concurrent); };
            var a=pool.submit(task);var b=pool.submit(task);
            assertThat(ready.await(5,java.util.concurrent.TimeUnit.SECONDS)).isTrue(); start.countDown();
            var ra=a.get(15,java.util.concurrent.TimeUnit.SECONDS);var rb=b.get(15,java.util.concurrent.TimeUnit.SECONDS);
            assertThat(List.of(ra.statusCode(),rb.statusCode())).containsExactlyInAnyOrder(201,409);
            problem(ra.statusCode()==409?ra:rb,409,"ORDER_CODE_CONFLICT");
        }
        String code=mapper.readTree(concurrent).get("code").asString();
        assertThat(jdbc.queryForObject("select count(*) from work_orders where code=?", Integer.class, code)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from work_order_operations o join work_orders w on o.order_id=w.id where w.code=?",Integer.class,code)).isEqualTo(2);
    }

    @Test
    void snapshotsSurviveChangedPrerequisites() throws Exception {
        var created=create(body(newCode()));
        assertThat(created.statusCode()).isEqualTo(201);
        var original=mapper.readTree(created.body());
        var changed=new it.protoforge.production.application.Prerequisites.Snapshots(
            new it.protoforge.production.domain.WorkOrder.Specification("SPEC-DEMO-026",1,"Changed title","OTHER","Changed",
                List.of(new it.protoforge.production.domain.WorkOrder.Operation(1,"NEW","Changed operation"))),
            new it.protoforge.production.domain.WorkOrder.Quote("QUOTE-DEMO-026","ACCEPTED",20));
        org.mockito.Mockito.doReturn(changed).when(prerequisites).resolve(org.mockito.ArgumentMatchers.any());
        try {
            var newer=create(body(newCode()));
            assertThat(mapper.readTree(newer.body()).get("specification").get("title").asString()).isEqualTo("Changed title");
            assertThat(mapper.readTree(get(PATH+"/"+original.get("id").asString(),token(claims(),KEY)).body())).isEqualTo(original);
        } finally { org.mockito.Mockito.reset(prerequisites); }
    }

    @Test
    void failedSnapshotWriteRollsBackWholeOrder() throws Exception {
        int before=count();
        String code=newCode();
        // Force a real PostgreSQL constraint failure after the parent insert.
        jdbc.execute("alter table work_order_operations add constraint test_write_failure check (code <> 'DRILL') not valid");
        try {
            assertThat(create(body(code)).statusCode()).isEqualTo(500);
            assertThat(count()).isEqualTo(before);
            assertThat(jdbc.queryForObject("select count(*) from work_orders where code=?",Integer.class,code)).isZero();
        } finally { jdbc.execute("alter table work_order_operations drop constraint test_write_failure"); }
    }

    @Test
    void realJwtChecksOnNewRoutesAndAuthorizationBeforeValidation() throws Exception {
        int before=count();
        String viewer=token(claims().claim("realm_access",Map.of("roles",List.of("viewer"))),KEY);
        for (String jwt:java.util.Arrays.asList(null,"not-a-jwt",viewer)) {
            int expected=viewer.equals(jwt)?403:401;
            assertThat(post("{",jwt,"text/plain").statusCode()).isEqualTo(expected);
            assertThat(get(PATH+"/bad",jwt).statusCode()).isEqualTo(expected);
        }
        for (String jwt:List.of(token(claims(),key("accepted")),
                token(claims().issuer("https://wrong.invalid"),KEY),token(claims().audience("wrong"),KEY),
                token(claims().expirationTime(Date.from(Instant.now().minusSeconds(120))),KEY),
                token(claims().notBeforeTime(Date.from(Instant.now().plusSeconds(120))),KEY))) {
            assertThat(post(body(newCode()),jwt,"application/json").statusCode()).isEqualTo(401);
            assertThat(get(PATH+"/"+java.util.UUID.randomUUID(),jwt).statusCode()).isEqualTo(401);
        }
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> orders.get(java.util.UUID.randomUUID()))
                .isInstanceOf(org.springframework.security.authentication.AuthenticationCredentialsNotFoundException.class);
        assertThat(count()).isEqualTo(before);
    }

    @Test
    void applicationRoleIsRestrictedAndMigrationsAreReal() {
        var role=jdbc.queryForMap("select rolsuper, rolcreatedb, rolcreaterole from pg_roles where rolname=current_user");
        assertThat(role.values()).containsOnly(false);
        assertThat(jdbc.queryForObject("select current_user",String.class)).isEqualTo("production_app");
        assertThat(jdbc.queryForObject("select count(*) from flyway_schema_history where version='1' and success",Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from work_orders where code='PF-026'",Integer.class)).isZero();
        for (String sql:List.of("create database forbidden_db", "create role forbidden_role", "select * from pg_authid")) {
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.execute(sql))
                    .isInstanceOf(org.springframework.dao.DataAccessException.class);
        }
    }

    @Test
    void databaseOutageIsBoundedAndRecovers() throws Exception {
        var created=create(body(newCode()));
        assertThat(created.statusCode()).isEqualTo(201);
        String location=created.headers().firstValue("Location").orElseThrow();
        var docker=POSTGRES.getDockerClient();
        docker.pauseContainerCmd(POSTGRES.getContainerId()).exec();
        long start=System.nanoTime();
        try {
            problem(get(location,token(claims(),KEY)),503,"DATABASE_UNAVAILABLE");
            problem(create(body(newCode())),503,"DATABASE_UNAVAILABLE");
            assertThat((System.nanoTime()-start)/1_000_000).isLessThan(11000);
            assertThat(get("/health",null).statusCode()).isEqualTo(200);
            assertThat(post("{",null,"text/plain").statusCode()).isEqualTo(401);
            String viewer=token(claims().claim("realm_access",Map.of("roles",List.of("viewer"))),KEY);
            assertThat(get(location,viewer).statusCode()).isEqualTo(403);
            problem(create("{"),400,"VALIDATION_ERROR");
            problem(create(body(newCode()).replace("QUOTE-DEMO-026", "UNKNOWN")),422,"REFERENCE_NOT_USABLE");
        } finally { docker.unpauseContainerCmd(POSTGRES.getContainerId()).exec(); }
        var recovered=get(location,token(claims(),KEY));
        assertThat(recovered.statusCode()).as(recovered.body()).isEqualTo(200);
        assertThat(mapper.readTree(recovered.body())).isEqualTo(mapper.readTree(created.body()));
    }

    @Test
    @org.springframework.security.test.context.support.WithMockUser(roles="viewer")
    void methodAuthorizationDeniesViewerWithoutHttp() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> orders.get(java.util.UUID.randomUUID()))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> orders.create(
                new it.protoforge.production.application.CreateOrder("DIRECT",20,"SPEC-DEMO-026",1,"QUOTE-DEMO-026")))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
    }

    @Test
    @org.springframework.security.test.context.support.WithMockUser(roles="viewer")
    void materialMethodsRequireProductionBeforeResourceLookup() {
        var order=java.util.UUID.randomUUID();var request=java.util.UUID.randomUUID();
        for (org.assertj.core.api.ThrowableAssert.ThrowingCallable operation:List.<org.assertj.core.api.ThrowableAssert.ThrowingCallable>of(
                ()->materials.reserve(order,request),()->materials.get(order,request),
                ()->materials.release(order,request),()->materials.reconcile(order,request))) {
            org.assertj.core.api.Assertions.assertThatThrownBy(operation)
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        }
    }

    private int status(JWTClaimsSet.Builder claims, RSAKey key) throws Exception {
        return get("/api/production/diagnostics", token(claims, key)).statusCode();
    }

    private HttpResponse<String> get(String path, String token) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        if (token != null) request.header("Authorization", "Bearer " + token);
        return CLIENT.send(request.GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private static JWTClaimsSet.Builder claims() {
        return new JWTClaimsSet.Builder().subject("test-user").issuer(ISSUER).audience(AUDIENCE)
                .issueTime(Date.from(Instant.now().minusSeconds(5)))
                .expirationTime(Date.from(Instant.now().plusSeconds(300)))
                .claim("realm_access", Map.of("roles", List.of("production")));
    }

    private static String token(JWTClaimsSet.Builder claims, RSAKey key) throws JOSEException {
        var jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID()).build(), claims.build());
        jwt.sign(new RSASSASigner(key));
        return jwt.serialize();
    }

    private static RSAKey key(String id) {
        try {
            return new RSAKeyGenerator(2048).keyID(id).generate();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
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
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
