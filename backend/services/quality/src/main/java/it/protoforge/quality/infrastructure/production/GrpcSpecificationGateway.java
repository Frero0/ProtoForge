package it.protoforge.quality.infrastructure.production;

import io.grpc.ManagedChannel;
import io.grpc.Metadata;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.netty.NettyChannelBuilder;
import io.grpc.stub.MetadataUtils;
import it.protoforge.quality.application.SpecificationGateway;
import it.protoforge.specification.v1.GetWorkOrderSpecificationRequest;
import it.protoforge.specification.v1.GetWorkOrderSpecificationResponse;
import it.protoforge.specification.v1.WorkOrderSpecificationsGrpc;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.grpc.client.ChannelBuilderOptions;
import org.springframework.grpc.client.GrpcChannelFactory;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

/**
 * Asks Production with gRPC (ADR-0012): one call, at most three seconds, no repetition. The channel opens its
 * connection at the first call, so Quality starts and works with Production off.
 */
@Component
public class GrpcSpecificationGateway implements SpecificationGateway {
    private static final Logger LOG = LoggerFactory.getLogger(GrpcSpecificationGateway.class);
    private static final Metadata.Key<String> AUTHORIZATION = Metadata.Key.of("authorization", Metadata.ASCII_STRING_MARSHALLER);
    /** For the whole call, connection included. */
    static final int LIMIT_SECONDS = 3;

    private final ManagedChannel channel;

    public GrpcSpecificationGateway(GrpcChannelFactory channels) {
        // Even without a retry policy the library sends again, by itself, a call that the server has not processed.
        // One second to close: the requests of the people are already over, and a forgotten connection would take five.
        channel = channels.createChannel("production", ChannelBuilderOptions.defaults().withShutdownGracePeriod(Duration.ofSeconds(1))
                .<NettyChannelBuilder>withCustomizer((name, builder) -> builder.disableRetry()));
    }

    @Override
    public OrderSpecification read(UUID workOrderId) {
        try {
            return usable(workOrderId, call(workOrderId));
        } catch (StatusRuntimeException e) {
            var code = e.getStatus().getCode();
            // After a failed connection the channel waits longer and longer, up to two minutes, failing every call at
            // once; it also keeps for 30 seconds the address it knew. Idle forgets both: the next call starts from
            // scratch. The calls in progress go on.
            if (code == Status.Code.UNAVAILABLE || code == Status.Code.DEADLINE_EXCEEDED) channel.enterIdle();
            throw unavailable(workOrderId, cause(code));
        }
    }

    private GetWorkOrderSpecificationResponse call(UUID workOrderId) {
        return WorkOrderSpecificationsGrpc.newBlockingStub(channel).withInterceptors(MetadataUtils.newAttachHeadersInterceptor(identity()))
                .withDeadlineAfter(LIMIT_SECONDS, TimeUnit.SECONDS)
                .getWorkOrderSpecification(GetWorkOrderSpecificationRequest.newBuilder().setWorkOrderId(workOrderId.toString()).build());
    }

    /** The token of the current request, already verified. Attached to the single call: the channel is shared. */
    private static Metadata identity() {
        if (!(SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken person)) {
            throw new IllegalStateException("Nessuna persona autenticata con un token");
        }
        var headers = new Metadata();
        headers.put(AUTHORIZATION, "Bearer " + person.getToken().getTokenValue());
        return headers;
    }

    /** In proto3 an absent field arrives empty or zero: an empty tolerance must not be shown. Unknown fields stop here. */
    private static OrderSpecification usable(UUID workOrderId, GetWorkOrderSpecificationResponse r) {
        if (!r.getWorkOrderId().equalsIgnoreCase(workOrderId.toString()) || r.getSpecificationId().isEmpty() || r.getSpecificationRevision() < 1
                || r.getTitle().isEmpty() || r.getMaterialCode().isEmpty() || r.getTolerances().isEmpty()) {
            throw unavailable(workOrderId, Cause.INCONSISTENT);
        }
        return new OrderSpecification(workOrderId, r.getSpecificationId(), r.getSpecificationRevision(), r.getTitle(), r.getMaterialCode(), r.getTolerances());
    }

    private static Cause cause(Status.Code code) {
        return switch (code) {
            case UNAVAILABLE -> Cause.UNREACHABLE;
            case DEADLINE_EXCEEDED -> Cause.TIMEOUT;
            case UNAUTHENTICATED, PERMISSION_DENIED -> Cause.REFUSED;
            // The lot comes from an event of Production: the order must exist there, and its ID is valid.
            case NOT_FOUND, INVALID_ARGUMENT -> Cause.INCONSISTENT;
            default -> Cause.UNEXPECTED;
        };
    }

    /** Neither the token nor the description received go to the log. */
    private static SpecificationUnavailable unavailable(UUID workOrderId, Cause cause) {
        LOG.warn("Specifica non disponibile: {} commessa {}", cause, workOrderId);
        return new SpecificationUnavailable(cause);
    }
}
