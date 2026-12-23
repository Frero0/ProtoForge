package it.protoforge.maintenance;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

/** One real PostgreSQL 18.7 for the tests, initialized by the same script as the Compose volume. */
final class MaintenanceDatabase {
    static final PostgreSQLContainer POSTGRES = start();
    private MaintenanceDatabase() {}

    private static PostgreSQLContainer start() {
        var db = new PostgreSQLContainer("postgres:18.7")
                .withDatabaseName("postgres").withUsername("postgres_admin").withPassword("admin-test-only")
                .withEnv("MAINTENANCE_DB_NAME", "maintenance").withEnv("MAINTENANCE_DB_USER", "maintenance_app").withEnv("MAINTENANCE_DB_PASSWORD", "maintenance-test-only")
                .withCopyToContainer(MountableFile.forHostPath("../../../infra/postgres/40-maintenance.sh"), "/docker-entrypoint-initdb.d/40-maintenance.sh");
        db.start();
        return db;
    }

    static void register(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", MaintenanceDatabase::url);
        registry.add("spring.datasource.username", () -> "maintenance_app");
        registry.add("spring.datasource.password", () -> "maintenance-test-only");
        registry.add("spring.jpa.properties.hibernate.session_factory.statement_inspector", StatementHook.class::getName);
    }
    static String url() {
        return "jdbc:postgresql://" + POSTGRES.getHost() + ":" + POSTGRES.getMappedPort(5432) + "/maintenance?connectTimeout=1&socketTimeout=3&cancelSignalTimeout=1";
    }
    static Connection connect() throws SQLException { return DriverManager.getConnection(url(), "maintenance_app", "maintenance-test-only"); }
    static void pause() { POSTGRES.getDockerClient().pauseContainerCmd(POSTGRES.getContainerId()).exec(); }
    static void unpause() { POSTGRES.getDockerClient().unpauseContainerCmd(POSTGRES.getContainerId()).exec(); }

    static void clear(JdbcTemplate jdbc) { jdbc.execute("DELETE FROM outbox_events; DELETE FROM stoppages; DELETE FROM machines"); }
}
