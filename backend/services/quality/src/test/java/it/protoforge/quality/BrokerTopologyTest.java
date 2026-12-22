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

/** AC10-15: the broker started with the versioned definitions is the one of x-topology, with minimal permissions. */
class BrokerTopologyTest {
    private static final JsonNode TOPOLOGY = Events.read("contracts/events/events-v1.asyncapi.json").get("x-topology");
    private static final Map<String, String> PASSWORDS = Map.of("production-service", "production-broker-local-only",
            "quality-service", "quality-broker-local-only", "broker-admin-local", "admin-broker-local-only");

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

    @Test
    void eachServiceCanOnlyDoWhatItNeeds() throws Exception {
        for (var service : List.of(List.of("production-service", "production.quality-events", "quality.production-events", "production.rework-completed", "quality.inspection-recorded"),
                List.of("quality-service", "quality.production-events", "production.quality-events", "quality.inspection-recorded", "production.rework-completed"))) {
            String user = service.get(0), own = service.get(1), other = service.get(2), key = service.get(3), foreign = service.get(4);
            var factory = new ConnectionFactory();
            factory.setHost(Broker.RABBIT.getHost()); factory.setPort(Broker.RABBIT.getAmqpPort());
            factory.setUsername(user); factory.setPassword(PASSWORDS.get(user)); factory.setAutomaticRecoveryEnabled(false);
            try (var connection = factory.newConnection()) {
                for (Attempt denied : List.<Attempt>of(c -> c.queueDeclare("mine", true, false, false, null), c -> c.exchangeDeclare("mine", "topic"),
                        c -> c.queueDelete(own), c -> c.queueBind(own, Broker.EXCHANGE, "#"), c -> c.queuePurge(other), c -> c.basicGet(other, true),
                        c -> c.basicGet(own + ".dlq", true), c -> c.basicGet(other + ".dlq", true),
                        c -> publish(c, Broker.EXCHANGE, foreign), c -> publish(c, "protoforge.dlx", own), c -> publish(c, "", own))) {
                    var channel = connection.createChannel();
                    channel.confirmSelect();
                    assertThatThrownBy(() -> denied.on(channel)).satisfies(e -> assertThat(reason(e)).as(user).contains("ACCESS_REFUSED"));
                }
                var channel = connection.createChannel();
                channel.confirmSelect();
                publish(channel, Broker.EXCHANGE, key);
                channel.basicGet(own, true);
            }
            assertThat(management(user, "queues").statusCode()).as("interfaccia di gestione").isEqualTo(401);
        }
        for (String queue : List.of("quality.production-events", "production.quality-events")) Broker.drain(queue);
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
