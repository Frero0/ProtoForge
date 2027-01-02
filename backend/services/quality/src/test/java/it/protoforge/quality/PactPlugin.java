package it.protoforge.quality;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.extension.BeforeAllCallback;
import org.junit.jupiter.api.extension.ExtensionContext;
import org.slf4j.LoggerFactory;

/**
 * Stops a gRPC contract test when the plugin is missing: left alone, Pact would download one by itself. Registered
 * before the Pact extension. The Maven build sets the folder and turns off the usage statistics.
 */
final class PactPlugin implements BeforeAllCallback {
    /** The version installed by tools/development/install-pact-plugin.py. */
    static final String VERSION = "0.8.1";

    @Override public void beforeAll(ExtensionContext context) {
        String folder = System.getenv("PACT_PLUGIN_DIR");
        if (folder == null || !"true".equals(System.getenv("pact_do_not_track"))) throw new IllegalStateException("Eseguire i test di contratto gRPC con Maven, che imposta cartella del plugin e divieto di statistiche");
        if (!Files.isRegularFile(Path.of(folder, "protobuf-" + VERSION, "pact-plugin.json")))
            throw new IllegalStateException("Manca il plugin gRPC di Pact " + VERSION + ": dalla radice della repository eseguire python tools/development/install-pact-plugin.py (python3 su Linux)");
        // The plugin writes its own log, next to itself, with the level of this logger: at debug it grows by a megabyte per run.
        ((Logger) LoggerFactory.getLogger("io.pact.plugins")).setLevel(Level.WARN);
    }
}
