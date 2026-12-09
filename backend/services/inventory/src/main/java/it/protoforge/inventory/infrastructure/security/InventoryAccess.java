package it.protoforge.inventory.infrastructure.security;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
@Component("inventoryAccess")
public class InventoryAccess {
    private final String subject;
    public InventoryAccess(@Value("${inventory.service-subject:}") String subject){this.subject=subject;}
    public boolean allowed(Authentication a,String permission) {
        if(!(a instanceof JwtAuthenticationToken t) || subject.isBlank()) return false;
        var j=t.getToken();
        if(!"protoforge-production-service".equals(j.getClaimAsString("azp")) || !subject.equals(j.getSubject())) return false;
        Object access=j.getClaim("resource_access");
        return access instanceof Map<?,?> m && m.get("protoforge-inventory") instanceof Map<?,?> c
            && c.get("roles") instanceof Collection<?> roles && roles.contains(permission);
    }
    public boolean human(Authentication a) {
        if(!(a instanceof JwtAuthenticationToken t)) return false;
        Object access=t.getToken().getClaim("realm_access");
        return access instanceof Map<?,?> m && m.get("roles") instanceof Collection<?> roles && roles.contains("inventory")
            && !"protoforge-production-service".equals(t.getToken().getClaimAsString("azp"));
    }
    public boolean read(Authentication a){return human(a) || allowed(a,"inventory.read");}
    public String owner(){var t=(JwtAuthenticationToken)SecurityContextHolder.getContext().getAuthentication();return t.getToken().getClaimAsString("azp")+":"+t.getToken().getSubject();}
    public String readerOwner(){return human(SecurityContextHolder.getContext().getAuthentication()) ? null : owner();}
}
