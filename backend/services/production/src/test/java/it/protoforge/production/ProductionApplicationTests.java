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
    @LocalServerPort
    int port;

    @DynamicPropertySource
    static void jwtProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.security.oauth2.resourceserver.jwt.issuer-uri", () -> ISSUER);
        registry.add("spring.security.oauth2.resourceserver.jwt.jwk-set-uri",
                () -> "http://127.0.0.1:" + JWKS.getAddress().getPort() + "/jwks");
    }

    @AfterAll
    static void closeJwks() {
        JWKS.stop(0);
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
