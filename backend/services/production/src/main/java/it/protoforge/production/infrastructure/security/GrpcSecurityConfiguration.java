package it.protoforge.production.infrastructure.security;

import io.grpc.Metadata;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.grpc.server.GlobalServerInterceptor;
import org.springframework.grpc.server.security.AuthenticationProcessInterceptor;
import org.springframework.grpc.server.security.BearerTokenAuthenticationExtractor;
import org.springframework.grpc.server.security.CallContext;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authorization.AuthorityAuthorizationManager;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationProvider;

/**
 * Who may call in gRPC: the HTTP filters do not see these calls. Same decoder and same roles as the REST routes, which
 * stay closed to the role quality; that role gets this one method, any other is denied. The interceptor of the starter,
 * replaced by this one, would only ask for a valid token.
 */
@Configuration(proxyBeanMethods = false)
class GrpcSecurityConfiguration {
    private static final String READ = WorkOrderSpecificationsGrpc.getGetWorkOrderSpecificationMethod().getFullMethodName();

    @Bean
    @GlobalServerInterceptor
    AuthenticationProcessInterceptor specificationReaders(JwtDecoder decoder) {
        var jwt = new JwtAuthenticationProvider(decoder);
        jwt.setJwtAuthenticationConverter(SecurityConfiguration.roles());
        var quality = AuthorityAuthorizationManager.<CallContext>hasRole("quality");
        return new AuthenticationProcessInterceptor(new ProviderManager(jwt), (headers, attributes, method) -> token(headers),
                (user, call) -> READ.equals(call.method().getFullMethodName()) ? quality.authorize(user, call) : new AuthorizationDecision(false));
    }

    /** Null when there is no token; "Bearer" followed by nothing is no token either, not an unexpected error. */
    private static Authentication token(Metadata headers) {
        try {
            return new BearerTokenAuthenticationExtractor().extract(headers, null, null);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
