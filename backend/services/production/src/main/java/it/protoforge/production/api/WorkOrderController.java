package it.protoforge.production.api;

import it.protoforge.production.application.WorkOrders;
import java.net.URI;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/production/work-orders")
@PreAuthorize("hasRole('production')")
public class WorkOrderController {
    private final WorkOrders orders;
    public WorkOrderController(WorkOrders orders) { this.orders = orders; }
    @PostMapping(consumes = "application/json", produces = "application/json")
    public ResponseEntity<WorkOrderResponse> create(@RequestBody JsonNode body) {
        var order = orders.create(CreateWorkOrderRequest.parse(body).command());
        return ResponseEntity.created(URI.create("/api/production/work-orders/" + order.id()))
                .body(WorkOrderResponse.from(order));
    }
    @GetMapping(value = "/{orderId}", produces = "application/json")
    public WorkOrderResponse get(@PathVariable String orderId) {
        if (!orderId.matches("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")) {
            throw CreateWorkOrderRequest.invalid();
        }
        return WorkOrderResponse.from(orders.get(UUID.fromString(orderId)));
    }
}
