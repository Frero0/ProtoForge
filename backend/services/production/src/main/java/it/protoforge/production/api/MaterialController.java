package it.protoforge.production.api;
import it.protoforge.production.application.*;
import it.protoforge.production.domain.Materials.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
@RestController @RequestMapping("/api/production/work-orders/{orderId}/material-reservations")
@PreAuthorize("hasRole('production')")
public class MaterialController {
    private final MaterialReservations reservations;
    public MaterialController(MaterialReservations reservations){this.reservations=reservations;}
    static UUID uuid(String s){if(s==null || !s.matches("[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}"))throw new MaterialFailure(400,"VALIDATION_ERROR");return UUID.fromString(s);}
    static void empty(JsonNode n){if(n==null || !n.isObject() || n.size()!=0)throw new MaterialFailure(400,"VALIDATION_ERROR");}
    public static String path(UUID order,UUID id){return "/api/production/work-orders/"+order+"/material-reservations/"+id;}
    @PostMapping(consumes="application/json")
    public ResponseEntity<?> reserve(@PathVariable String orderId,@RequestHeader(value="Idempotency-Key",required=false) String key,@RequestBody JsonNode body){
        empty(body);var r=reservations.reserve(uuid(orderId),uuid(key));var a=r.attempt();
        if(a.status().equals("REJECTED"))return rejection(a);
        return response(a,a.status().equals("RESERVED") && r.created()?201:200);
    }
    private ResponseEntity<?> rejection(Attempt a){
        var d=a.lastObserved();int status=d.reasonCode().equals("MATERIAL_NOT_USABLE")?422:409;var p=MaterialErrors.problem(status,d.reasonCode());
        p.put("requestId",a.requestId());p.put("stateUrl",path(a.workOrderId(),a.requestId()));p.put("decision",d);
        if(d.shortages()!=null)p.put("shortages",d.shortages());if(d.blockingRequestId()!=null)p.put("blockingRequestId",d.blockingRequestId());
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(p);
    }
    private ResponseEntity<?> response(Attempt a,int success){
        int status=Set.of("PENDING","UNKNOWN","RELEASE_PENDING").contains(a.status())?202:success;
        return ResponseEntity.status(status).header("Location",path(a.workOrderId(),a.requestId())).body(a);
    }
    @GetMapping("/{requestId}")
    public Attempt get(@PathVariable String orderId,@PathVariable String requestId){return reservations.get(uuid(orderId),uuid(requestId));}
    @PostMapping(value="/{requestId}/reconcile",consumes="application/json")
    public ResponseEntity<?> reconcile(@PathVariable String orderId,@PathVariable String requestId,@RequestBody JsonNode body){empty(body);return response(reservations.reconcile(uuid(orderId),uuid(requestId)),200);}
    @PutMapping(value="/{requestId}/release",consumes="application/json")
    public ResponseEntity<?> release(@PathVariable String orderId,@PathVariable String requestId,@RequestBody JsonNode body){empty(body);return response(reservations.release(uuid(orderId),uuid(requestId)),200);}
}
