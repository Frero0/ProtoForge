package it.protoforge.quality;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

/** One real PostgreSQL 18.7 for the tests, initialized by the same script as the Compose volume. */
final class QualityDatabase {
    static final PostgreSQLContainer POSTGRES = start();
    private QualityDatabase() {}

    private static PostgreSQLContainer start() {
        var db = new PostgreSQLContainer("postgres:18.7")
                .withDatabaseName("postgres").withUsername("postgres_admin").withPassword("admin-test-only")
                .withEnv("QUALITY_DB_NAME", "quality").withEnv("QUALITY_DB_USER", "quality_app").withEnv("QUALITY_DB_PASSWORD", "quality-test-only")
                .withCopyToContainer(MountableFile.forHostPath("../../../infra/postgres/30-quality.sh"), "/docker-entrypoint-initdb.d/30-quality.sh");
        db.start();
        return db;
    }

    static void register(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", QualityDatabase::url);
        registry.add("spring.datasource.username", () -> "quality_app");
        registry.add("spring.datasource.password", () -> "quality-test-only");
    }
    static String url() {
        return "jdbc:postgresql://" + POSTGRES.getHost() + ":" + POSTGRES.getMappedPort(5432) + "/quality?connectTimeout=1&socketTimeout=3&cancelSignalTimeout=1";
    }
    static Connection connect() throws SQLException { return DriverManager.getConnection(url(), "quality_app", "quality-test-only"); }
    static void pause() { POSTGRES.getDockerClient().pauseContainerCmd(POSTGRES.getContainerId()).exec(); }
    static void unpause() { POSTGRES.getDockerClient().unpauseContainerCmd(POSTGRES.getContainerId()).exec(); }

    /** Each test starts from empty tables. */
    static void clear(JdbcTemplate jdbc) {
        for (String table : new String[] {"completed_reworks", "inspections", "pieces", "lots", "operation_completions", "inbox_events", "outbox_events"}) {
            jdbc.execute("DELETE FROM " + table);
        }
    }
}
