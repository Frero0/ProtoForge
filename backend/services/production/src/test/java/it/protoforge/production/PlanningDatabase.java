package it.protoforge.production;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

/** One real PostgreSQL 18.7 for the planning tests, initialized by the same script as the Compose volume. */
final class PlanningDatabase {
    static final PostgreSQLContainer POSTGRES = start();
    private PlanningDatabase() {}

    private static PostgreSQLContainer start() {
        var db = new PostgreSQLContainer("postgres:18.7")
                .withDatabaseName("postgres").withUsername("postgres_admin").withPassword("admin-test-only")
                .withEnv("PRODUCTION_DB_NAME", "production")
                .withEnv("PRODUCTION_DB_USER", "production_app")
                .withEnv("PRODUCTION_DB_PASSWORD", "production-test-only")
                .withCopyToContainer(MountableFile.forHostPath("../../../infra/postgres/10-production.sh"),
                        "/docker-entrypoint-initdb.d/10-production.sh");
        db.start();
        return db;
    }

    static String url(String database) {
        return "jdbc:postgresql://" + POSTGRES.getHost() + ":" + POSTGRES.getMappedPort(5432) + "/" + database
                + "?connectTimeout=1&socketTimeout=3&cancelSignalTimeout=1";
    }
    static Connection app(String database) throws SQLException {
        var c = DriverManager.getConnection(url(database), "production_app", "production-test-only");
        try (var s = c.createStatement()) { s.execute("SET lock_timeout='1s'; SET statement_timeout='2s'"); }
        return c;
    }
    static Connection admin() throws SQLException {
        return DriverManager.getConnection(url("postgres"), "postgres_admin", "admin-test-only");
    }
}
