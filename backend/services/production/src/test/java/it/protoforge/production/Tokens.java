package it.protoforge.production;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import org.springframework.test.context.DynamicPropertyRegistry;

/** Isolated issuer: the service verifies signature, times, issuer, audience and roles with its real decoder. */
final class Tokens {
    private static final String ISSUER = "https://issuer.example.invalid/realm";
    private static final RSAKey KEY = key();
    private static final HttpServer JWKS = jwks();
    private Tokens() {}

    static void register(DynamicPropertyRegistry registry) {
        registry.add("spring.security.oauth2.resourceserver.jwt.issuer-uri", () -> ISSUER);
        registry.add("spring.security.oauth2.resourceserver.jwt.jwk-set-uri", () -> "http://127.0.0.1:" + JWKS.getAddress().getPort() + "/jwks");
    }
    static String withRole(String role) { return sign(claims(role), KEY); }
    static String expired() {
        return sign(claims("production").issueTime(Date.from(Instant.now().minusSeconds(900))).expirationTime(Date.from(Instant.now().minusSeconds(600))), KEY);
    }
    static String forAudience(String audience) { return sign(claims("production").audience(audience), KEY); }
    static String withRoles(String... roles) { return sign(claims("").claim("realm_access", Map.of("roles", List.of(roles))), KEY); }
    static String fromAnotherIssuer() { return sign(claims("quality").issuer("https://other.example.invalid/realm"), KEY); }
    static String signedByAnother() { return sign(claims("production"), key()); }

    private static JWTClaimsSet.Builder claims(String role) {
        return new JWTClaimsSet.Builder().subject("test-user").issuer(ISSUER).audience("protoforge-production")
                .issueTime(Date.from(Instant.now().minusSeconds(5))).expirationTime(Date.from(Instant.now().plusSeconds(300)))
                .claim("realm_access", Map.of("roles", List.of(role)));
    }
    private static String sign(JWTClaimsSet.Builder claims, RSAKey key) {
        try {
            var jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID()).build(), claims.build());
            jwt.sign(new RSASSASigner(key));
            return jwt.serialize();
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
    private static RSAKey key() {
        try { return new RSAKeyGenerator(2048).keyID("accepted").generate(); } catch (Exception e) { throw new IllegalStateException(e); }
    }
    private static HttpServer jwks() {
        try {
            var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/jwks", exchange -> {
                byte[] body = new JWKSet(KEY.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, body.length);
                try (var output = exchange.getResponseBody()) { output.write(body); }
            });
            server.start();
            return server;
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
}
