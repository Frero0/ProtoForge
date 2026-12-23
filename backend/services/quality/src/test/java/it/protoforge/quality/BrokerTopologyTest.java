package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.rabbitmq.client.AMQP;
import com.rabbitmq.client.Channel;
import com.rabbitmq.client.ConnectionFactory;
import com.rabbitmq.client.ShutdownSignalException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** AC10-15 and AC12-18: the broker started with the versioned definitions is the one of x-topology, with minimal permissions. */
class BrokerTopologyTest {
    private static final JsonNode TOPOLOGY = Events.read("contracts/events/events-v1.asyncapi.json").get("x-topology");
    private static final Map<String, String> PASSWORDS = Map.of("production-service", "production-broker-local-only",
            "quality-service", "quality-broker-local-only", "maintenance-service", "maintenance-broker-local-only", "broker-admin-local", "admin-broker-local-only");

    private static HttpResponse<String> management(String user, String path) throws Exception {
        String basic = Base64.getEncoder().encodeToString((user + ":" + PASSWORDS.get(user)).getBytes(StandardCharsets.UTF_8));
        return HttpClient.newHttpClient().send(HttpRequest.newBuilder(URI.create(Broker.RABBIT.getHttpUrl() + "/api/" + path))
                .header("Authorization", "Basic " + basic).build(), HttpResponse.BodyHandlers.ofString());
    }
    private static Set<String> set(JsonNode items, java.util.function.Function<JsonNode, String> form) {
        var result = new TreeSet<String>();
        for (var item : items) assertThat(result.add(form.apply(item))).isTrue();
        return result;
    }
    /** Independent of the order of the fields. */
    private static String fields(JsonNode object) { var map = new TreeMap<String, String>(); object.propertyNames().forEach(n -> map.put(n, object.get(n).toString())); return map.toString(); }

    @Test
    void theImportedTopologyIsTheOneOfTheContract() throws Exception {
        assertThat("rabbitmq:4.4.2-management").isEqualTo(TOPOLOGY.get("image").asString()).isEqualTo(Broker.RABBIT.getDockerImageName());
        var live = Events.MAPPER.readTree(management("broker-admin-local", "definitions").body());
        var exchanges = set(live.get("exchanges"), e -> e.get("name").asString() + " " + e.get("type").asString() + " " + e.get("durable") + " " + e.get("auto_delete"));
        exchanges.removeIf(e -> e.startsWith("amq."));
        assertThat(exchanges).isEqualTo(set(TOPOLOGY.get("exchanges"), e -> e.get("name").asString() + " " + e.get("type").asString() + " " + e.get("durable") + " " + e.get("autoDelete")));
        assertThat(set(live.get("queues"), q -> q.get("name").asString() + " " + q.get("durable") + " " + q.get("auto_delete") + " " + fields(q.get("arguments"))))
                .isEqualTo(set(TOPOLOGY.get("queues"), q -> q.get("name").asString() + " " + q.get("durable") + " " + q.get("autoDelete") + " " + fields(q.get("arguments"))));
        assertThat(set(live.get("bindings"), b -> b.get("source").asString() + " " + b.get("routing_key").asString() + " " + b.get("destination").asString()))
                .isEqualTo(set(TOPOLOGY.get("bindings"), b -> b.get("source").asString() + " " + b.get("routingKey").asString() + " " + b.get("destination").asString()));
        assertThat(set(live.get("users"), u -> u.get("name").asString() + " " + u.get("tags"))).isEqualTo(set(TOPOLOGY.get("users"), u -> u.get("name").asString() + " " + u.get("tags")));
        assertThat(set(live.get("permissions"), p -> p.get("user").asString() + " " + p.get("configure") + p.get("write") + p.get("read")))
                .isEqualTo(set(TOPOLOGY.get("users"), u -> u.get("name").asString() + " " + u.at("/permissions/configure") + u.at("/permissions/write") + u.at("/permissions/read")));
        var topics = new TreeSet<String>();
        for (var u : TOPOLOGY.get("users")) for (var p : u.get("topicPermissions")) topics.add(u.get("name").asString() + " " + p.get("exchange") + p.get("write") + p.get("read"));
        assertThat(set(live.get("topic_permissions"), p -> p.get("user").asString() + " " + p.get("exchange") + p.get("write") + p.get("read"))).isEqualTo(topics);
        assertThat(live.get("policies").isEmpty()).isTrue();
    }

    interface Attempt { void on(Channel channel) throws Exception; }

    /** What each user may do; every other queue and event of the contract must be refused. */
    record Service(String user, List<String> reads, List<String> publishes) {}

    @Test
    void eachServiceCanOnlyDoWhatItNeeds() throws Exception {
        var services = List.of(
                new Service("production-service", List.of("production.quality-events", "production.maintenance-events"),
                        List.of("production.operation-completed", "production.rework-completed")),
                new Service("quality-service", List.of("quality.production-events"), List.of("quality.inspection-recorded")),
                new Service("maintenance-service", List.of(), List.of("maintenance.machine-stopped", "maintenance.machine-restored")));
        var queues = set(TOPOLOGY.get("queues"), q -> q.get("name").asString());
        var events = services.stream().flatMap(s -> s.publishes().stream()).toList();
        for (var service : services) {
            var factory = new ConnectionFactory();
            factory.setHost(Broker.RABBIT.getHost()); factory.setPort(Broker.RABBIT.getAmqpPort());
            factory.setUsername(service.user()); factory.setPassword(PASSWORDS.get(service.user())); factory.setAutomaticRecoveryEnabled(false);
            var denied = new LinkedHashMap<String, Attempt>();
            denied.put("creare una coda", c -> c.queueDeclare("mine", true, false, false, null));
            denied.put("creare un exchange", c -> c.exchangeDeclare("mine", "topic"));
            denied.put("pubblicare su protoforge.dlx", c -> publish(c, "protoforge.dlx", "production.quality-events"));
            denied.put("pubblicare direttamente in una coda", c -> publish(c, "", "production.quality-events"));
            for (var queue : queues) {
                denied.put("eliminare " + queue, c -> c.queueDelete(queue));
                denied.put("collegare " + queue, c -> c.queueBind(queue, Broker.EXCHANGE, "#"));
                if (!service.reads().contains(queue)) {
                    denied.put("svuotare " + queue, c -> c.queuePurge(queue));
                    denied.put("leggere " + queue, c -> c.basicGet(queue, true));
                }
            }
            for (var event : events) if (!service.publishes().contains(event)) denied.put("pubblicare " + event, c -> publish(c, Broker.EXCHANGE, event));
            try (var connection = factory.newConnection()) {
                for (var attempt : denied.entrySet()) {
                    var channel = connection.createChannel();
                    channel.confirmSelect();
                    assertThatThrownBy(() -> attempt.getValue().on(channel)).as(service.user() + " non può " + attempt.getKey())
                            .satisfies(e -> assertThat(reason(e)).contains("ACCESS_REFUSED"));
                }
                var channel = connection.createChannel();
                channel.confirmSelect();
                for (var event : service.publishes()) publish(channel, Broker.EXCHANGE, event);
                for (var queue : service.reads()) channel.basicGet(queue, true);
            }
            assertThat(management(service.user(), "queues").statusCode()).as("interfaccia di gestione").isEqualTo(401);
        }
        for (var queue : queues) Broker.drain(queue);
    }
    private static void publish(Channel channel, String exchange, String key) throws Exception {
        channel.basicPublish(exchange, key, new AMQP.BasicProperties(), "{}".getBytes(StandardCharsets.UTF_8));
        channel.waitForConfirmsOrDie(5000);
    }
    private static String reason(Throwable e) {
        for (Throwable c = e; c != null; c = c.getCause()) if (c instanceof ShutdownSignalException s) return s.getMessage();
        return String.valueOf(e);
    }
}
