package it.protoforge.quality.api;

import it.protoforge.quality.domain.Inspecting.Reason;
import it.protoforge.quality.domain.Inspecting.Rejected;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Closed Problem with the stable codes and titles of the Quality contract. Not limited to the controller: a wrong
 * Content-Type is refused before a handler is chosen.
 */
@RestControllerAdvice
public class QualityErrors {
    static final class Invalid extends RuntimeException {
        Invalid() { super("VALIDATION_ERROR", null, false, false); }
    }

    private static final Map<String, String> TITLE = Map.of(
            "VALIDATION_ERROR", "Richiesta non valida",
            "LOT_NOT_FOUND", "Lotto non aperto per la commessa",
            "PIECE_NOT_FOUND", "Pezzo non appartenente alla commessa",
            "LOT_NOT_OPEN", "Lavorazioni non ancora completate: verifica non registrabile",
            "INSPECTION_CONFLICT", "Verifica già registrata con contenuto diverso",
            "PIECE_ALREADY_ACCEPTED", "Pezzo già accettato",
            "REWORK_NOT_COMPLETED", "Pezzo respinto: rilavorazione non ancora completata",
            "INSPECTION_NUMBER_UNEXPECTED", "Numero di verifica diverso da quello atteso",
            "UNSUPPORTED_MEDIA_TYPE", "Tipo di contenuto non supportato",
            "DATABASE_UNAVAILABLE", "Database temporaneamente non disponibile");

    private static ResponseEntity<Map<String, Object>> problem(int status, String code, Integer expectedNumber) {
        var p = new LinkedHashMap<String, Object>();
        p.put("type", "about:blank"); p.put("title", TITLE.get(code)); p.put("status", status); p.put("code", code);
        if (expectedNumber != null) p.put("expectedInspectionNumber", expectedNumber);
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(p);
    }

    @ExceptionHandler(Rejected.class)
    ResponseEntity<Map<String, Object>> rejected(Rejected e) {
        boolean missing = e.reason() == Reason.LOT_NOT_FOUND || e.reason() == Reason.PIECE_NOT_FOUND;
        return problem(missing ? 404 : 409, e.reason().name(), e.expectedNumber());
    }

    @ExceptionHandler({Invalid.class, HttpMessageNotReadableException.class})
    ResponseEntity<Map<String, Object>> invalid() { return problem(400, "VALIDATION_ERROR", null); }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    ResponseEntity<Map<String, Object>> media() { return problem(415, "UNSUPPORTED_MEDIA_TYPE", null); }

    // Connection failures, lock or statement timeouts: the transaction is rolled back, repeating is safe.
    @ExceptionHandler({org.springframework.dao.DataAccessException.class, org.springframework.transaction.TransactionException.class,
            jakarta.persistence.PersistenceException.class})
    ResponseEntity<Map<String, Object>> database() { return problem(503, "DATABASE_UNAVAILABLE", null); }
}
