package it.protoforge.inventory.api;
import it.protoforge.inventory.application.*;
import it.protoforge.inventory.domain.Reservation.*;
import java.net.URI;
import java.util.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
@RestController
public class InventoryController {
    private final InventoryReservations reservations;
    public InventoryController(InventoryReservations reservations){this.reservations=reservations;}
    @GetMapping("/health") public Map<String,String> health(){return Map.of("status","UP");}
    public static String path(UUID id){return "/api/inventory/reservation-requests/"+id;}
    @PutMapping(value="/api/inventory/reservation-requests/{requestId}",consumes="application/json")
    public ResponseEntity<?> reserve(@PathVariable String requestId,@RequestBody JsonNode body){
        var result=reservations.reserve(ReservationInput.uuid(requestId),ReservationInput.request(body));var d=result.decision();
        if(d.status().equals("REJECTED"))return rejection(d);
        return ResponseEntity.status(result.created()?201:200).location(URI.create(path(d.requestId()))).body(d);
    }
    static ResponseEntity<?> rejection(Decision d){
        int status=d.reasonCode().equals("MATERIAL_NOT_USABLE")?422:409;var p=InventoryErrors.problem(status,d.reasonCode());
        p.put("requestId",d.requestId());p.put("stateUrl",path(d.requestId()));p.put("decision",d);
        if(d.shortages()!=null)p.put("shortages",d.shortages());if(d.blockingRequestId()!=null)p.put("blockingRequestId",d.blockingRequestId());
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(p);
    }
    @GetMapping("/api/inventory/reservation-requests/{requestId}")
    public Decision get(@PathVariable String requestId){return reservations.get(ReservationInput.uuid(requestId));}
    @PutMapping(value="/api/inventory/reservation-requests/{requestId}/release",consumes="application/json")
    public Decision release(@PathVariable String requestId,@RequestBody JsonNode body){ReservationInput.empty(body);return reservations.release(ReservationInput.uuid(requestId));}
    @GetMapping("/api/inventory/materials/{materialCode}/stock")
    public Stock stock(@PathVariable String materialCode){return reservations.stock(ReservationInput.code(materialCode));}
}
