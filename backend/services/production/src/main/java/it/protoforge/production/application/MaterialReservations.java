package it.protoforge.production.application;
import it.protoforge.production.domain.Materials.*;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
@Service @PreAuthorize("hasRole('production')")
public class MaterialReservations {
    private final MaterialStore store;private final InventoryGateway gateway;
    public MaterialReservations(MaterialStore store,InventoryGateway gateway){this.store=store;this.gateway=gateway;}
    public record CommandResult(Attempt attempt,boolean created){}
    public CommandResult reserve(UUID order,UUID key){
        var start=store.begin(order,key);var a=start.attempt();
        if(start.send()){var o=gateway.reserve(a);a=store.observe(a,o.decision(),o.cause());}
        return new CommandResult(a,start.send());
    }
    public Attempt get(UUID order,UUID request){return store.get(order,request);}
    public Attempt release(UUID order,UUID request){
        var start=store.release(order,request);if(!start.send())return start.attempt();
        var o=gateway.release(start.attempt());return store.observe(start.attempt(),o.decision(),o.cause());
    }
    public Attempt reconcile(UUID order,UUID request){
        var a=store.get(order,request);if(a.terminal())return a;
        var o=gateway.get(a);
        if(o.absent()){
            if(a.lastObserved()==null && a.intent().equals("RESERVE"))o=gateway.reserve(a);
            else o=new InventoryGateway.Observation(null,"DEPENDENCY_PROTOCOL_ERROR",false);
        }else if(o.decision()!=null && a.intent().equals("RELEASE") && o.decision().status().equals("RESERVED")){
            if(a.lastObserved()!=null && !a.lastObserved().equals(o.decision()))o=new InventoryGateway.Observation(null,"DEPENDENCY_PROTOCOL_ERROR",false);
            else o=gateway.release(a);
        }
        return store.observe(a,o.decision(),o.cause());
    }
}
