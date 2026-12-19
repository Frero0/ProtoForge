package it.protoforge.production.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.servlet.http.HttpServletRequest;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.web.BearerTokenAuthenticationEntryPoint;
import org.springframework.security.web.firewall.RequestRejectedException;

/** The handler and the components it delegates to must not read what the firewall rejected. */
class RejectedRequestsTest {
    /** Everything else, URI, query, parameters, path info and body included, is out of bounds. */
    private static final Set<String> READABLE = Set.of("getMethod", "getContentType", "getHeader(Authorization)",
            "getScheme", "getServerName", "getServerPort", "getContextPath");
    private static final String PATH = "/api/production/work-orders/1e230650-4da9-4c06-9647-f41fd5062001%0A/work-plan";

    private final JwtDecoder decoder = token -> {
        if (token.equals("invalid")) throw new BadJwtException("invalid");
        return Jwt.withTokenValue(token).header("alg", "none").subject("user")
                .claim("realm_access", Map.of("roles", List.of(token))).build();
    };

    private MockHttpServletResponse handle(HttpServletRequest request) throws Exception {
        var response = new MockHttpServletResponse();
        new SecurityConfiguration().requestRejectedHandler(decoder).handle(request, response, new RequestRejectedException("rejected"));
        return response;
    }

    private static MockHttpServletRequest rejected(String method, String token, String media) {
        var request = new MockHttpServletRequest(method, PATH);
        request.setQueryString("access_token=query");
        request.setParameter("access_token", "parameter");
        request.setPathInfo(PATH);
        if (token != null) request.addHeader("Authorization", "Bearer " + token);
        if (media != null) request.setContentType(media);
        request.setContent("{".getBytes(StandardCharsets.UTF_8));
        return request;
    }

    private static HttpServletRequest recording(HttpServletRequest target, Set<String> accesses) {
        return (HttpServletRequest) Proxy.newProxyInstance(HttpServletRequest.class.getClassLoader(), new Class<?>[] {HttpServletRequest.class},
                (proxy, method, args) -> {
                    accesses.add(method.getName() + (method.getName().equals("getHeader") ? "(" + args[0] + ")" : ""));
                    try { return method.invoke(target, args); } catch (InvocationTargetException e) { throw e.getCause(); }
                });
    }

    @ParameterizedTest
    @CsvSource({
            "GET,,,401", "GET,invalid,,401", "POST,,application/x-www-form-urlencoded,401", "PUT,***,text/plain,401",
            "GET,viewer,,403", "PUT,viewer,text/plain,403",
            "PUT,production,text/plain,415", "POST,production,application/x-www-form-urlencoded,415", "PUT,production,,415",
            "GET,production,,400", "PUT,production,application/json,400"})
    void readsOnlyMethodTwoHeadersAndServerBase(String method, String token, String media, int status) throws Exception {
        var accesses = new TreeSet<String>();
        var response = handle(recording(rejected(method, token, media), accesses));
        assertThat(response.getStatus()).isEqualTo(status);
        assertThat(accesses).contains("getHeader(Authorization)").isSubsetOf(READABLE);
    }

    /** The chain uses the default entry point: same challenge for every server base, default ports included. */
    @ParameterizedTest
    @CsvSource({"http,localhost,8080,''", "http,localhost,80,''", "https,example.invalid,443,/app", "https,example.invalid,8443,/app", "http,[::1],8080,''"})
    void challengeMatchesTheChainDefault(String scheme, String host, int port, String context) throws Exception {
        var request = rejected("GET", null, null);
        var valid = new MockHttpServletRequest("GET", context + PATH.replace("%0A", ""));
        for (var r : List.of(request, valid)) {
            r.setScheme(scheme); r.setServerName(host); r.setServerPort(port); r.setContextPath(context);
        }
        var expected = new MockHttpServletResponse();
        new BearerTokenAuthenticationEntryPoint().commence(valid, expected, new InsufficientAuthenticationException("anonymous"));
        assertThat(expected.getHeader("WWW-Authenticate")).contains("resource_metadata=");
        assertThat(handle(request).getHeader("WWW-Authenticate")).isEqualTo(expected.getHeader("WWW-Authenticate"));
    }
}
