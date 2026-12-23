package it.protoforge.production.infrastructure.security;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

@org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity
@Configuration
public class SecurityConfiguration {
    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(requests -> requests
                        .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.GET, "/health").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/production/diagnostics").hasRole("production")
                        .requestMatchers(HttpMethod.POST, "/api/production/work-orders").hasRole("production")
                        .requestMatchers(HttpMethod.GET, "/api/production/work-orders/*").hasRole("production")
                        .requestMatchers(HttpMethod.POST, "/api/production/work-orders/*/material-reservations", "/api/production/work-orders/*/material-reservations/*/reconcile").hasRole("production")
                        .requestMatchers(HttpMethod.GET, "/api/production/work-orders/*/material-reservations/*").hasRole("production")
                        .requestMatchers(HttpMethod.PUT, "/api/production/work-orders/*/material-reservations/*/release").hasRole("production")
                        .requestMatchers(HttpMethod.GET, "/api/production/resources", "/api/production/machine-stoppages", "/api/production/work-orders/*/work-plan").hasRole("production")
                        .requestMatchers(HttpMethod.PUT, "/api/production/work-orders/*/work-plan/operations/*/assignment").hasRole("production")
                        .requestMatchers(HttpMethod.POST, "/api/production/work-orders/*/work-plan/operations/*/completion").hasRole("production")
                        .requestMatchers(HttpMethod.GET, "/api/production/work-orders/*/quality").hasRole("production")
                        .requestMatchers(HttpMethod.PUT, "/api/production/work-orders/*/pieces/*/reworks/*").hasRole("production")
                        .requestMatchers(HttpMethod.POST, "/api/production/work-orders/*/pieces/*/reworks/*/completion").hasRole("production")
                        .anyRequest().denyAll())
                .oauth2ResourceServer(resource -> resource.jwt(jwt -> jwt.jwtAuthenticationConverter(roles())))
                .httpBasic(basic -> basic.disable())
                .formLogin(form -> form.disable())
                .build();
    }

    // The strict firewall stays: a rejected URL (e.g. encoded line feed in an ID) is answered with the contract's
    // precedence, 401 and 403 before 415 and the 400 Problem.
    @Bean
    org.springframework.security.web.firewall.RequestRejectedHandler requestRejectedHandler(JwtDecoder decoder) {
        return new RejectedRequests(decoder, roles());
    }

    private static JwtAuthenticationConverter roles() {
        var converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(SecurityConfiguration::realmRoles);
        return converter;
    }

    private static Collection<GrantedAuthority> realmRoles(Jwt jwt) {
        Object access = jwt.getClaims().get("realm_access");
        if (!(access instanceof Map<?, ?> realm) || !(realm.get("roles") instanceof Collection<?> roles)) {
            return List.of();
        }
        return roles.stream()
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .map(role -> (GrantedAuthority) new SimpleGrantedAuthority("ROLE_" + role))
                .toList();
    }
}
