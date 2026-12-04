package it.protoforge.production.api;

import it.protoforge.production.application.OrderFailure;
import java.net.URI;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice
class OrderErrors {
    @ExceptionHandler(OrderFailure.class)
    ProblemDetail failure(OrderFailure e) {
        return switch (e.reason()) {
            case VALIDATION -> problem(400, "Richiesta non valida", "VALIDATION_ERROR");
            case REFERENCE -> problem(422, "Prerequisiti simulati non utilizzabili o incoerenti", "REFERENCE_NOT_USABLE");
            case NOT_FOUND -> problem(404, "Commessa non trovata", "ORDER_NOT_FOUND");
            case CONFLICT -> problem(409, "Codice commessa già presente", "ORDER_CODE_CONFLICT");
        };
    }
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ProblemDetail malformed() { return problem(400, "Richiesta non valida", "VALIDATION_ERROR"); }
    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    ProblemDetail media() { return problem(415, "Tipo di contenuto non supportato", "UNSUPPORTED_MEDIA_TYPE"); }
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail integrity(DataIntegrityViolationException e) {
        for (Throwable cause=e; cause!=null; cause=cause.getCause()) {
            if (cause instanceof ConstraintViolationException c && "23505".equals(c.getSQLState())
                    && "uq_work_orders_code".equals(c.getConstraintName())) {
                return failure(new OrderFailure(OrderFailure.Reason.CONFLICT));
            }
        }
        throw e;
    }
    @ExceptionHandler({DataAccessResourceFailureException.class, CannotCreateTransactionException.class})
    ProblemDetail unavailable() { return problem(503, "Database temporaneamente non disponibile", "DATABASE_UNAVAILABLE"); }
    @ExceptionHandler(org.springframework.orm.jpa.JpaSystemException.class)
    ProblemDetail transactionConnectionFailure(org.springframework.orm.jpa.JpaSystemException e) {
        // A socket failure can close the connection before Hibernate rolls back.
        for (Throwable cause=e; cause!=null; cause=cause.getCause()) {
            if (cause instanceof org.hibernate.exception.JDBCConnectionException) return unavailable();
            if (cause instanceof java.sql.SQLException sql
                    && ((sql.getSQLState()!=null && sql.getSQLState().startsWith("08"))
                        || "Connection is closed".equals(sql.getMessage()))) return unavailable();
        }
        throw e;
    }
    private static ProblemDetail problem(int status, String title, String code) {
        var p = ProblemDetail.forStatus(status);
        p.setType(URI.create("about:blank")); p.setTitle(title); p.setProperty("code", code);
        return p;
    }
}
