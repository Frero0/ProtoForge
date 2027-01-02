package it.protoforge.production.api;

import io.grpc.Status;
import io.grpc.StatusException;
import io.grpc.StatusRuntimeException;
import it.protoforge.production.application.OrderFailure;
import java.sql.SQLException;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.hibernate.exception.JDBCConnectionException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.grpc.server.exception.GrpcExceptionHandler;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationServiceException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.jwt.JwtDecoderInitializationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.CannotCreateTransactionException;

/**
 * The gRPC statuses of the contract, with fixed descriptions. First in order and never undecided: the handler of the
 * starter would answer UNAUTHENTICATED also when the keys of Keycloak cannot be reached. Answers and log carry no text
 * of the exception, which may quote a token or a query: the log has only its types.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class SpecificationErrors implements GrpcExceptionHandler {
    private static final Logger LOG = LoggerFactory.getLogger(SpecificationErrors.class);

    @Override
    public StatusException handleException(Throwable e) {
        var code = code(e);
        if (code == Status.Code.UNAVAILABLE) LOG.warn("Specifica non leggibile: {} {}", code, types(e));
        if (code == Status.Code.INTERNAL) LOG.error("Specifica non leggibile: {} {}", code, types(e));
        return code.toStatus().withDescription(description(code)).asException();
    }

    private static Status.Code code(Throwable e) {
        return switch (e) {
            case StatusRuntimeException s -> s.getStatus().getCode();
            // Not a refusal: without the keys the token cannot be judged.
            case AuthenticationServiceException _ -> Status.Code.UNAVAILABLE;
            case JwtDecoderInitializationException _ -> Status.Code.UNAVAILABLE;
            case AuthenticationException _ -> Status.Code.UNAUTHENTICATED;
            case AccessDeniedException _ -> Status.Code.PERMISSION_DENIED;
            case OrderFailure f when f.reason() == OrderFailure.Reason.NOT_FOUND -> Status.Code.NOT_FOUND;
            default -> causes(e).anyMatch(SpecificationErrors::databaseUnavailable) ? Status.Code.UNAVAILABLE : Status.Code.INTERNAL;
        };
    }

    /**
     * No connection, a connection lost halfway, a lock or statement timeout. Not every database exception: a wrong
     * query, or an error of ours translated by the persistence layer, would look like an outage.
     */
    private static boolean databaseUnavailable(Throwable e) {
        return e instanceof DataAccessResourceFailureException || e instanceof TransientDataAccessException
                || e instanceof CannotCreateTransactionException || e instanceof JDBCConnectionException
                || e instanceof SQLException s && (s.getSQLState() != null && s.getSQLState().startsWith("08") || "Connection is closed".equals(s.getMessage()));
    }

    private static String description(Status.Code code) {
        return switch (code) {
            case UNAUTHENTICATED -> "Token assente o non valido";
            case PERMISSION_DENIED -> "Ruolo quality mancante";
            case INVALID_ARGUMENT -> "Identificativo della commessa non valido";
            case UNAVAILABLE -> "Servizio temporaneamente non disponibile";
            case NOT_FOUND -> "Commessa non trovata";
            // The caller gave up: nobody reads this answer.
            case CANCELLED -> "Chiamata annullata";
            default -> "Errore interno";
        };
    }

    private static Stream<Throwable> causes(Throwable e) { return Stream.iterate(e, Objects::nonNull, Throwable::getCause).limit(10); }
    private static String types(Throwable e) {
        return causes(e).map(t -> t.getClass().getName()).collect(Collectors.joining(" < "));
    }
}
