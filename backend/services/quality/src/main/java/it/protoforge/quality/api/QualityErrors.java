package it.protoforge.quality.api;

import it.protoforge.quality.application.ReportPrinter.ReportUnavailable;
import it.protoforge.quality.application.SpecificationGateway.SpecificationUnavailable;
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
 * Closed Problem with the stable codes and titles of the contracts of Quality. Not limited to the controller: a wrong
 * Content-Type is refused before a handler is chosen.
 */
@RestControllerAdvice
public class QualityErrors {
    static final class Invalid extends RuntimeException {
        Invalid() { super("VALIDATION_ERROR", null, false, false); }
    }

    private static final Map<String, String> TITLE = Map.ofEntries(
            Map.entry("VALIDATION_ERROR", "Richiesta non valida"),
            Map.entry("LOT_NOT_FOUND", "Lotto non aperto per la commessa"),
            Map.entry("PIECE_NOT_FOUND", "Pezzo non appartenente alla commessa"),
            Map.entry("LOT_NOT_OPEN", "Lavorazioni non ancora completate: verifica non registrabile"),
            Map.entry("INSPECTION_CONFLICT", "Verifica già registrata con contenuto diverso"),
            Map.entry("PIECE_ALREADY_ACCEPTED", "Pezzo già accettato"),
            Map.entry("REWORK_NOT_COMPLETED", "Pezzo respinto: rilavorazione non ancora completata"),
            Map.entry("INSPECTION_NUMBER_UNEXPECTED", "Numero di verifica diverso da quello atteso"),
            Map.entry("UNSUPPORTED_MEDIA_TYPE", "Tipo di contenuto non supportato"),
            Map.entry("DATABASE_UNAVAILABLE", "Database temporaneamente non disponibile"),
            Map.entry("SPECIFICATION_UNAVAILABLE", "Specifica della commessa non disponibile"),
            Map.entry("LOT_NOT_FINISHED", "Lotto non ancora finito"),
            Map.entry("REPORT_TOO_LARGE", "Lotto troppo grande per il rapporto"),
            Map.entry("REPORT_UNAVAILABLE", "Rapporto di collaudo non disponibile"));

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

    // Whatever Production answered: its 401, 403 or 404 would tell the person something false about the session or the lot.
    @ExceptionHandler(SpecificationUnavailable.class)
    ResponseEntity<Map<String, Object>> specification() { return problem(503, "SPECIFICATION_UNAVAILABLE", null); }

    @ExceptionHandler(ReportUnavailable.class)
    ResponseEntity<Map<String, Object>> report() { return problem(503, "REPORT_UNAVAILABLE", null); }
}
