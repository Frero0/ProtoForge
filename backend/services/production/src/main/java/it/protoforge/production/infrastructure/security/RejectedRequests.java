package it.protoforge.production.infrastructure.security;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.InvalidMediaTypeException;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.BearerTokenAuthenticationToken;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationProvider;
import org.springframework.security.oauth2.server.resource.web.BearerTokenAuthenticationEntryPoint;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.access.BearerTokenAccessDeniedHandler;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.firewall.RequestRejectedException;
import org.springframework.security.web.firewall.RequestRejectedHandler;
import org.springframework.security.web.util.UrlUtils;

/**
 * Answers a request rejected by the strict firewall (for example an encoded line feed in an ID) in the contract's
 * order: JWT (401), role production (403), Content-Type of commands (415), and only then the 400 Problem.
 * The request reaches neither the security chain nor the controllers: the checks use the same decoder, role
 * mapping, challenge and denial components as the chain. Of the rejected request, the handler and its delegates read
 * only the method, the Authorization and Content-Type headers and, for the 401 challenge, the server base (scheme,
 * host, port and context path): never the URI, query, parameters, path info or body.
 */
final class RejectedRequests implements RequestRejectedHandler {
    private static final String PROBLEM = "{\"type\":\"about:blank\",\"title\":\"%s\",\"status\":%d,\"code\":\"%s\"}";

    private final BearerTokenResolver tokens = new DefaultBearerTokenResolver();
    private final AuthenticationEntryPoint unauthenticated = challenge();
    private final AccessDeniedHandler denied = new BearerTokenAccessDeniedHandler();
    private final JwtAuthenticationProvider jwt;

    RejectedRequests(JwtDecoder decoder, Converter<Jwt, ? extends AbstractAuthenticationToken> roles) {
        jwt = new JwtAuthenticationProvider(decoder);
        jwt.setJwtAuthenticationConverter(roles);
    }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, RequestRejectedException rejected)
            throws IOException, ServletException {
        Authentication user;
        try {
            String token = tokens.resolve(request);
            if (token == null) {
                unauthenticated.commence(request, response, new InsufficientAuthenticationException("Full authentication is required"));
                return;
            }
            // A decoder failure other than an invalid token (e.g. keys unreachable) propagates, as in the chain.
            user = jwt.authenticate(new BearerTokenAuthenticationToken(token));
        } catch (OAuth2AuthenticationException e) {
            unauthenticated.commence(request, response, e);
            return;
        }
        if (user.getAuthorities().stream().noneMatch(a -> "ROLE_production".equals(a.getAuthority()))) {
            denied.handle(authenticated(request, user), response, new AccessDeniedException("Access Denied"));
            return;
        }
        // Every PUT and POST route of the service consumes application/json and requires a body.
        String method = request.getMethod();
        if (("PUT".equals(method) || "POST".equals(method)) && !json(request.getContentType())) {
            problem(response, 415, "Tipo di contenuto non supportato", "UNSUPPORTED_MEDIA_TYPE");
            return;
        }
        problem(response, 400, "Richiesta non valida", "VALIDATION_ERROR");
    }

    /**
     * The entry point of the chain, with the same resource_metadata value computed from the server base alone:
     * the default resolver first builds the full request URL, reading the rejected URI and query, then drops them.
     */
    private static AuthenticationEntryPoint challenge() {
        var entryPoint = new BearerTokenAuthenticationEntryPoint();
        entryPoint.setResourceMetadataParameterResolver(request -> UrlUtils.buildFullRequestUrl(request.getScheme(),
                request.getServerName(), request.getServerPort(),
                request.getContextPath() + "/.well-known/oauth-protected-resource", null));
        return entryPoint;
    }

    private static boolean json(String contentType) {
        if (contentType == null || contentType.isEmpty()) return false;
        try {
            return MediaType.APPLICATION_JSON.includes(MediaType.parseMediaType(contentType));
        } catch (InvalidMediaTypeException e) {
            return false;
        }
    }

    /** The denial handler describes the caller's token in the challenge, as for an authenticated request of the chain. */
    private static HttpServletRequest authenticated(HttpServletRequest request, Authentication user) {
        return new HttpServletRequestWrapper(request) {
            @Override public Principal getUserPrincipal() { return user; }
        };
    }

    private static void problem(HttpServletResponse response, int status, String title, String code) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.getOutputStream().write(PROBLEM.formatted(title, status, code).getBytes(StandardCharsets.UTF_8));
    }
}
