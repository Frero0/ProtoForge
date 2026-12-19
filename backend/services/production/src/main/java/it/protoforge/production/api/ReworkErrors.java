package it.protoforge.production.api;

import it.protoforge.production.domain.Outcomes.Reason;
import it.protoforge.production.domain.Outcomes.Rejected;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Closed Problem with the stable codes and titles of the rework contract. The 415 is answered by OrderErrors. */
@RestControllerAdvice(assignableTypes = ReworkController.class)
@org.springframework.core.annotation.Order(0)
public class ReworkErrors {
    static final class Invalid extends RuntimeException {
        Invalid() { super("VALIDATION_ERROR", null, false, false); }
    }

    private static final Map<String, String> TITLE = Map.of(
            "VALIDATION_ERROR", "Richiesta non valida",
            "ORDER_NOT_FOUND", "Commessa non trovata",
            "PIECE_NOT_FOUND", "Pezzo non appartenente alla commessa",
            "OUTCOME_NOT_AVAILABLE", "Esito della verifica non ancora disponibile in Produzione",
            "PIECE_NOT_REJECTED", "La verifica indicata non è respinta",
            "REWORK_NOT_REQUESTED", "Rilavorazione non ancora decisa",
            "DATABASE_UNAVAILABLE", "Database temporaneamente non disponibile");

    private static ResponseEntity<Map<String, Object>> problem(int status, String code) {
        var p = new LinkedHashMap<String, Object>();
        p.put("type", "about:blank"); p.put("title", TITLE.get(code)); p.put("status", status); p.put("code", code);
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(p);
    }

    @ExceptionHandler(Rejected.class)
    ResponseEntity<Map<String, Object>> rejected(Rejected e) {
        boolean missing = e.reason() == Reason.ORDER_NOT_FOUND || e.reason() == Reason.PIECE_NOT_FOUND;
        return problem(missing ? 404 : 409, e.reason().name());
    }

    @ExceptionHandler({Invalid.class, HttpMessageNotReadableException.class})
    ResponseEntity<Map<String, Object>> invalid() { return problem(400, "VALIDATION_ERROR"); }

    // Connection failures, lock or statement timeouts: the transaction is rolled back, repeating is safe.
    @ExceptionHandler({org.springframework.dao.DataAccessException.class, org.springframework.transaction.TransactionException.class,
            jakarta.persistence.PersistenceException.class})
    ResponseEntity<Map<String, Object>> database() { return problem(503, "DATABASE_UNAVAILABLE"); }
}
