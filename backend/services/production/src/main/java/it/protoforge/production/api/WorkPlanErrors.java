package it.protoforge.production.api;

import it.protoforge.production.domain.Planning.Reason;
import it.protoforge.production.domain.Planning.Rejected;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Closed Problem with the stable codes and titles of the planning contract; the stopped machines use only the last one. */
@RestControllerAdvice(assignableTypes = {WorkPlanController.class, MachineStoppageController.class})
@org.springframework.core.annotation.Order(0)
public class WorkPlanErrors {
    static final class Invalid extends RuntimeException {
        Invalid() { super("VALIDATION_ERROR", null, false, false); }
    }

    private static final Map<Reason, Integer> STATUS = Map.ofEntries(
            Map.entry(Reason.ORDER_NOT_FOUND, 404), Map.entry(Reason.OPERATION_NOT_FOUND, 404),
            Map.entry(Reason.OPERATION_ALREADY_COMPLETED, 409), Map.entry(Reason.MATERIALS_NOT_RESERVED, 409),
            Map.entry(Reason.OPERATION_OUT_OF_SEQUENCE, 409), Map.entry(Reason.MACHINE_STOPPED, 409),
            Map.entry(Reason.MACHINE_BUSY, 409), Map.entry(Reason.OPERATOR_BUSY, 409), Map.entry(Reason.OPERATION_NOT_ASSIGNED, 409),
            Map.entry(Reason.OPERATION_CHANGED, 412),
            Map.entry(Reason.MACHINE_NOT_FOUND, 422), Map.entry(Reason.OPERATOR_NOT_FOUND, 422),
            Map.entry(Reason.MACHINE_INCOMPATIBLE, 422), Map.entry(Reason.OPERATOR_NOT_QUALIFIED, 422));
    private static final Map<String, String> TITLE = Map.ofEntries(
            Map.entry("VALIDATION_ERROR", "Richiesta non valida"),
            Map.entry("ORDER_NOT_FOUND", "Commessa non trovata"),
            Map.entry("OPERATION_NOT_FOUND", "Lavorazione non presente nella commessa"),
            Map.entry("OPERATION_ALREADY_COMPLETED", "Lavorazione già completata"),
            Map.entry("MATERIALS_NOT_RESERVED", "Materiali della commessa non riservati"),
            Map.entry("OPERATION_OUT_OF_SEQUENCE", "Lavorazione non ancora assegnabile: ne precede una non completata"),
            Map.entry("MACHINE_STOPPED", "Macchina ferma"),
            Map.entry("MACHINE_BUSY", "Macchina già impegnata da un'altra lavorazione assegnata"),
            Map.entry("OPERATOR_BUSY", "Operatore già impegnato in un'altra lavorazione assegnata"),
            Map.entry("OPERATION_NOT_ASSIGNED", "Lavorazione non assegnata"),
            Map.entry("OPERATION_CHANGED", "Lavorazione cambiata"),
            Map.entry("UNSUPPORTED_MEDIA_TYPE", "Tipo di contenuto non supportato"),
            Map.entry("MACHINE_NOT_FOUND", "Macchina sconosciuta"),
            Map.entry("OPERATOR_NOT_FOUND", "Operatore sconosciuto"),
            Map.entry("MACHINE_INCOMPATIBLE", "Macchina incompatibile con la lavorazione"),
            Map.entry("OPERATOR_NOT_QUALIFIED", "Operatore non qualificato per la lavorazione"),
            Map.entry("DATABASE_UNAVAILABLE", "Database temporaneamente non disponibile"));

    static ResponseEntity<Map<String, Object>> problem(int status, String code) {
        var p = new LinkedHashMap<String, Object>();
        p.put("type", "about:blank"); p.put("title", TITLE.get(code)); p.put("status", status); p.put("code", code);
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(p);
    }

    @ExceptionHandler(Rejected.class)
    ResponseEntity<Map<String, Object>> rejected(Rejected e) { return problem(STATUS.get(e.reason()), e.reason().name()); }

    @ExceptionHandler({Invalid.class, HttpMessageNotReadableException.class})
    ResponseEntity<Map<String, Object>> invalid() { return problem(400, "VALIDATION_ERROR"); }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    ResponseEntity<Map<String, Object>> media() { return problem(415, "UNSUPPORTED_MEDIA_TYPE"); }

    // Connection failures, lock or statement timeouts: the transaction is rolled back, repeating is safe.
    @ExceptionHandler({org.springframework.dao.DataAccessException.class, org.springframework.transaction.TransactionException.class,
            jakarta.persistence.PersistenceException.class})
    ResponseEntity<Map<String, Object>> database() { return problem(503, "DATABASE_UNAVAILABLE"); }
}
