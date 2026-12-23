package it.protoforge.maintenance;

import com.rabbitmq.client.AMQP.BasicProperties;
import com.rabbitmq.client.Channel;
import com.rabbitmq.client.Connection;
import com.rabbitmq.client.ConnectionFactory;
import com.rabbitmq.client.GetResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.rabbitmq.RabbitMQContainer;
import org.testcontainers.utility.MountableFile;

/** One real RabbitMQ with the versioned definitions, the same image and files as Compose. */
final class Broker {
    static final RabbitMQContainer RABBIT = start();
    static final String EXCHANGE = "protoforge.events";
    private static final ConnectionFactory ADMIN = admin();
    private static Connection connection;
    private Broker() {}

    private static RabbitMQContainer start() {
        var broker = new RabbitMQContainer("rabbitmq:4.4.2-management")
                .withCopyFileToContainer(MountableFile.forHostPath("../../../infra/rabbitmq/protoforge.conf", 0644), "/etc/rabbitmq/conf.d/20-protoforge.conf")
                .withCopyFileToContainer(MountableFile.forHostPath("../../../infra/rabbitmq/definitions.json", 0644), "/etc/rabbitmq/protoforge-definitions.json");
        broker.start();
        return broker;
    }

    static void register(DynamicPropertyRegistry registry) {
        registry.add("spring.rabbitmq.host", RABBIT::getHost);
        registry.add("spring.rabbitmq.port", RABBIT::getAmqpPort);
    }

    private static ConnectionFactory admin() {
        var f = new ConnectionFactory();
        f.setHost(RABBIT.getHost()); f.setPort(RABBIT.getAmqpPort());
        f.setUsername("broker-admin-local"); f.setPassword("admin-broker-local-only");
        f.setAutomaticRecoveryEnabled(false);
        return f;
    }

    interface Work<T> { T on(Channel channel) throws Exception; }
    static synchronized <T> T admin(Work<T> work) throws Exception {
        if (connection == null || !connection.isOpen()) connection = ADMIN.newConnection();
        try (var channel = connection.createChannel()) { return work.on(channel); }
    }

    /** Takes and acknowledges every message now in the queue. */
    static List<GetResponse> drain(String queue) throws Exception {
        return admin(c -> {
            var messages = new ArrayList<GetResponse>();
            for (GetResponse m; (m = c.basicGet(queue, true)) != null;) messages.add(m);
            return messages;
        });
    }
    static String text(GetResponse message) { return new String(message.getBody(), StandardCharsets.UTF_8); }

    static void publish(String key, String body) throws Exception {
        admin(c -> {
            c.confirmSelect();
            c.basicPublish(EXCHANGE, key, new BasicProperties.Builder().contentType("application/json").deliveryMode(2).build(),
                    body.getBytes(StandardCharsets.UTF_8));
            c.waitForConfirmsOrDie(5000);
            return null;
        });
    }

    /** Stops and restarts the real broker inside its container: the mapped port does not change. */
    static void stop() throws Exception { control("stop_app"); }
    static void restart() throws Exception { control("start_app"); }
    static void dropConnections() throws Exception { control("close_all_connections", "test"); }
    private static void control(String... command) throws Exception {
        var line = new ArrayList<>(List.of("rabbitmqctl"));
        line.addAll(List.of(command));
        var result = RABBIT.execInContainer(line.toArray(String[]::new));
        if (result.getExitCode() != 0) throw new IllegalStateException(result.getStderr());
    }
}
