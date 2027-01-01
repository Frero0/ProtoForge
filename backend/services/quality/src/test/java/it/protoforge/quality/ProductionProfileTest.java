package it.protoforge.quality;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.boot.Banner;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.core.env.Environment;
import org.springframework.core.io.support.PropertiesLoaderUtils;

/** Reads the configuration through the real startup of Spring Boot, with an empty application: no database, no broker. */
class ProductionProfileTest {
    static class Empty {}
    private static final String URL = "spring.datasource.url";
    private static final String SPECIFICATION = "spring.grpc.client.channel.production.target";
    private static final String TIMEOUTS = "?connectTimeout=1&socketTimeout=3&cancelSignalTimeout=1";

    private static Environment start(Map<String, String> values) {
        var arguments = values.entrySet().stream().map(e -> "--" + e.getKey() + "=" + e.getValue()).toArray(String[]::new);
        try (var context = new SpringApplicationBuilder(Empty.class).web(WebApplicationType.NONE).bannerMode(Banner.Mode.OFF).run(arguments)) {
            return context.getEnvironment();
        }
    }
    private static String[] required() throws Exception {
        return PropertiesLoaderUtils.loadAllProperties("application-production.properties").getProperty("deployment.required").split(",");
    }
    static Stream<String> requiredNames() throws Exception { return Arrays.stream(required()); }
    /** Values recognizable in a message, plus the profile. */
    private static Map<String, String> complete() throws Exception {
        var values = new TreeMap<String, String>();
        for (var name : required()) values.put(name, "value-of-" + name.toLowerCase());
        values.put("spring.profiles.active", "production");
        return values;
    }

    @Test
    void withoutTheProfileNothingChanges() {
        var environment = start(Map.of());
        assertThat(environment.getProperty("server.address")).isEqualTo("127.0.0.1");
        assertThat(environment.getProperty(URL)).isEqualTo("jdbc:postgresql://127.0.0.1:5433/quality" + TIMEOUTS);
        assertThat(environment.getProperty("spring.security.oauth2.resourceserver.jwt.issuer-uri")).isEqualTo("http://localhost:8180/realms/protoforge-local");
        assertThat(environment.containsProperty("spring.security.oauth2.resourceserver.jwt.jwk-set-uri")).isFalse();
    }

    @Test
    void theProfileListensEverywhereAndKeepsTheDatabaseTimeouts() throws Exception {
        var environment = start(complete());
        assertThat(environment.getProperty("server.address")).isEqualTo("0.0.0.0");
        assertThat(environment.getProperty(URL)).isEqualTo("jdbc:postgresql://value-of-quality_db_host:5432/quality" + TIMEOUTS);
        assertThat(environment.getProperty("spring.datasource.password")).isEqualTo("value-of-quality_db_password");
        assertThat(environment.getProperty("spring.security.oauth2.resourceserver.jwt.issuer-uri")).isEqualTo("value-of-keycloak_issuer");
        assertThat(environment.getProperty("spring.security.oauth2.resourceserver.jwt.jwk-set-uri")).isEqualTo("value-of-keycloak_jwks_uri");
        assertThat(environment.getProperty(SPECIFICATION)).isEqualTo("static://value-of-production_grpc_target");
    }

    @ParameterizedTest
    @MethodSource("requiredNames")
    void eachMissingOrBlankValueStopsTheStartupAndIsNamedWithoutValues(String name) throws Exception {
        for (var blank : new String[] {null, "", " "}) {
            var values = complete();
            if (blank == null) values.remove(name); else values.put(name, blank);
            assertThatThrownBy(() -> start(values)).isInstanceOf(IllegalStateException.class)
                    .hasMessage("Configurazione production incompleta, valori mancanti: " + name);
        }
    }

    @Test
    void theListCoversEveryValueWithoutDefaultAndNoDevelopmentPasswordIsLeft() throws Exception {
        var profile = PropertiesLoaderUtils.loadAllProperties("application-production.properties");
        var used = new java.util.TreeSet<String>();
        for (var value : profile.values()) {
            var matcher = java.util.regex.Pattern.compile("\\$\\{([^}]*)}").matcher(value.toString());
            while (matcher.find()) used.add(matcher.group(1));
        }
        assertThat(used).containsExactlyInAnyOrder(required());
        var development = PropertiesLoaderUtils.loadAllProperties("application.properties");
        assertThat(development.stringPropertyNames().stream().filter(n -> n.matches(".*(password|secret|subject)"))).isNotEmpty()
                .allSatisfy(n -> assertThat(profile.stringPropertyNames()).contains(n));
    }

    /** Same mechanism as /run/secrets, with a temporary directory. */
    @Test
    void valuesCanComeFromFiles(@TempDir Path secrets) throws Exception {
        var values = complete();
        values.remove("QUALITY_DB_PASSWORD");
        Files.writeString(secrets.resolve("QUALITY_DB_PASSWORD"), "from-file\n");
        values.put("spring.config.additional-location", "configtree:" + secrets + "/");
        assertThat(start(values).getProperty("spring.datasource.password")).isEqualTo("from-file");
    }
}
