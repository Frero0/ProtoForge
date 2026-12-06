package it.protoforge.inventory.infrastructure.security;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
@Configuration
@org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity
public class SecurityConfiguration {
    @Bean SecurityFilterChain chain(HttpSecurity http,InventoryAccess access) throws Exception {
        return http.csrf(c->c.disable()).sessionManagement(s->s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(r->r
                .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll()
                .requestMatchers(HttpMethod.GET,"/health").permitAll()
                .requestMatchers(HttpMethod.GET,"/api/inventory/reservation-requests/*","/api/inventory/materials/*/stock")
                    .access((a,c)->new org.springframework.security.authorization.AuthorizationDecision(access.read(a.get())))
                .requestMatchers(HttpMethod.PUT,"/api/inventory/reservation-requests/*/release")
                    .access((a,c)->new org.springframework.security.authorization.AuthorizationDecision(access.allowed(a.get(),"inventory.release")))
                .requestMatchers(HttpMethod.PUT,"/api/inventory/reservation-requests/*")
                    .access((a,c)->new org.springframework.security.authorization.AuthorizationDecision(access.allowed(a.get(),"inventory.reserve")))
                .anyRequest().denyAll())
            .oauth2ResourceServer(o->o.jwt(j->{})).httpBasic(b->b.disable()).formLogin(f->f.disable()).build();
    }
}
