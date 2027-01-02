package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;

import it.protoforge.quality.application.ProductionFacts;
import it.protoforge.quality.infrastructure.messaging.EventReader;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** AC16-11, in one process: Quality starts with Production off, stays healthy, records inspections and finds Production when it arrives. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ProductionOffTests {
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static final String ORDER = "/api/quality/work-orders/" + Events.PF026;
    private static int productionPort;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) throws IOException {
        QualityDatabase.register(registry); Tokens.register(registry);
        try (var free = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"))) { productionPort = free.getLocalPort(); }
        registry.add("spring.grpc.client.channel.production.target", () -> "static://127.0.0.1:" + productionPort);
    }

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired ProductionFacts facts;
    @Autowired EventReader reader;

    private HttpResponse<String> send(String method, String path, String body) throws Exception {
        return CLIENT.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + Tokens.withRole("quality")).header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void worksWithoutProductionAndFindsItWhenItArrives() throws Exception {
        QualityTables.clear(jdbc);
        facts.apply(reader.read(Events.bytes(Events.example("drillCompleted"))));
        for (int i = 1; i <= 3; i++) {
            var refused = send("GET", ORDER + "/specification", null);
            assertThat(refused.statusCode()).isEqualTo(503);
            assertThat(refused.body()).contains("SPECIFICATION_UNAVAILABLE");
            assertThat(send("GET", "/health", null).statusCode()).isEqualTo(200);
            assertThat(send("PUT", ORDER + "/pieces/PF-026-P00" + i + "/inspections/1", "{\"outcome\":\"ACCEPTED\"}").statusCode()).isEqualTo(201);
        }
        try (var production = new TrialProduction("127.0.0.1", productionPort)) {
            assertThat(send("GET", ORDER + "/specification", null).statusCode()).isEqualTo(200);
            assertThat(production.calls).hasSize(1);
        }
    }
}
