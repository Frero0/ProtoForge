package it.protoforge.production.api;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TechnicalController {
    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP");
    }

    @GetMapping("/api/production/diagnostics")
    public Map<String, String> diagnostics() {
        return Map.of("service", "production");
    }
}
