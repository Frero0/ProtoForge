package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;

import au.com.dius.pact.core.model.DefaultPactReader;
import au.com.dius.pact.core.model.V4Pact;
import au.com.dius.pact.provider.ConsumerInfo;
import au.com.dius.pact.provider.ProviderVerifier;
import au.com.dius.pact.provider.RequestData;
import au.com.dius.pact.provider.VerificationResult;
import com.google.protobuf.ByteString;
import com.google.protobuf.UnknownFieldSet;
import it.protoforge.specification.v1.GetWorkOrderSpecificationResponse;
import java.io.IOException;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.grpc.server.lifecycle.GrpcServerLifecycle;

/** AC16-14: the pact verified by Production notices a field removed or with another number, and tolerates an added one. */
@ExtendWith(PactPlugin.class)
@SpringBootTest(classes = TrialSpecifications.class, webEnvironment = SpringBootTest.WebEnvironment.NONE,
    // The plugin writes its own log, next to itself, with the level of this logger: otherwise it grows by a megabyte per run.
    properties = {"spring.grpc.server.address=127.0.0.1", "spring.grpc.server.port=0", "logging.level.io.pact.plugins=warn"})
class SpecificationPactSensitivityTest {
    private static final String TOKEN = "header.payload.only-for-the-sensitivity-test";
    @Autowired GrpcServerLifecycle server;
    @Autowired TrialSpecifications trial;

    /** The server is shared with the other classes, which run in any order and expect the example. */
    @AfterEach
    void restore() { trial.answer = TrialSpecifications.EXAMPLE; }

    /** The verifications that fail must not write the token anywhere either. */
    @AfterAll
    static void theTokenIsNotInAnyFile() throws IOException { SpecificationProviderPactTest.noTokenInTheFiles(TOKEN); }

    @Test
    void everyNeededFieldIsProtected() {
        var example = TrialSpecifications.EXAMPLE;
        assertThat(accepted(example)).as("risposta completa").isTrue();
        assertThat(accepted(example.toBuilder().setUnknownFields(numbered(15, "aggiunta futura")).build())).as("campo aggiunto").isTrue();
        var fields = GetWorkOrderSpecificationResponse.getDescriptor().getFields();
        assertThat(fields).hasSize(6);
        for (var field : fields) {
            var removed = example.toBuilder().clearField(field);
            assertThat(accepted(removed.build())).as("senza " + field.getName()).isFalse();
            // What a server compiled with another number for this field sends.
            removed.setUnknownFields(numbered(field.getNumber() + 20, example.getField(field)));
            assertThat(accepted(removed.build())).as("numero cambiato per " + field.getName()).isFalse();
        }
    }

    private static UnknownFieldSet numbered(int number, Object value) {
        var field = UnknownFieldSet.Field.newBuilder();
        if (value instanceof Integer integer) field.addVarint(integer); else field.addLengthDelimited(ByteString.copyFromUtf8((String) value));
        return UnknownFieldSet.newBuilder().addField(number, field.build()).build();
    }

    private boolean accepted(GetWorkOrderSpecificationResponse answer) {
        trial.answer = answer;
        return accepted(server, this, Map.of("authorization", "Bearer " + TOKEN));
    }

    /** The verification of SpecificationProviderPactTest, with its outcome returned instead of failing the test. */
    static boolean accepted(GrpcServerLifecycle server, Object test, Map<String, String> authorization) {
        var pact = (V4Pact) DefaultPactReader.INSTANCE.loadPact(Path.of(SpecificationProviderPactTest.PACTS, "quality-production.json").toFile());
        var interaction = pact.getInteractions().getFirst().asV4Interaction();
        var target = SpecificationProviderPactTest.target(server);
        var verifier = new ProviderVerifier();
        target.prepareVerifier(verifier, test, pact);
        var prepared = target.prepareRequest(pact, interaction, new HashMap<>());
        var metadata = ((RequestData) prepared.getFirst()).getMetadata();
        metadata.remove("authorization");
        metadata.putAll(authorization);
        var result = verifier.verifyInteractionViaPlugin(target.getProviderInfo("production", null), new ConsumerInfo("quality"), pact, interaction,
            prepared.getSecond(), prepared.getFirst(), Map.of("userConfig", target.getUserConfig()));
        return result instanceof VerificationResult.Ok;
    }
}
