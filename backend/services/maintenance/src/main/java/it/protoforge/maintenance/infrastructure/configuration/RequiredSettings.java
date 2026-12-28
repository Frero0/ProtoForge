package it.protoforge.maintenance.infrastructure.configuration;

import java.util.Arrays;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.util.StringUtils;

/**
 * Stops the startup, before any connection, when a value listed in deployment.required is missing or blank.
 * Only the production profile declares the list. Spring alone would use an unresolved password as it is written.
 */
public class RequiredSettings implements EnvironmentPostProcessor {
    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        var missing = Arrays.stream(environment.getProperty("deployment.required", String[].class, new String[0]))
                .filter(name -> !StringUtils.hasText(environment.getProperty(name))).toList();
        if (!missing.isEmpty()) {
            throw new IllegalStateException("Configurazione production incompleta, valori mancanti: " + String.join(", ", missing));
        }
    }
}
