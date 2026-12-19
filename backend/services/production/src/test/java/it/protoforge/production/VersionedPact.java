package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import org.junit.jupiter.api.extension.AfterAllCallback;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.extension.ExtensionContext;

/**
 * The pact written by the consumer test must be the versioned one, which the producer verifies: a changed expectation
 * has to reach contracts/events/pacts. Registered before the Pact extension, so it runs after the file is written.
 */
final class VersionedPact implements AfterAllCallback {
    static final Path FOLDER = ContractSchema.ROOT.resolve("contracts/events/pacts");

    @Override public void afterAll(ExtensionContext context) {
        String file = context.getRequiredTestClass().getAnnotation(File.class).value();
        var generated = Events.MAPPER.readTree(Path.of("target/pacts", file).toFile());
        assertThat(generated).as("copiare target/pacts/" + file + " in contracts/events/pacts").isEqualTo(Events.MAPPER.readTree(FOLDER.resolve(file).toFile()));
    }

    @ExtendWith(VersionedPact.class)
    @java.lang.annotation.Retention(java.lang.annotation.RetentionPolicy.RUNTIME)
    @interface File { String value(); }
}
