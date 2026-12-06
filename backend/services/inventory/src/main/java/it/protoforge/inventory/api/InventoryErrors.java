package it.protoforge.inventory.api;
import it.protoforge.inventory.application.ReservationFailure;
import java.util.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
@RestControllerAdvice
public class InventoryErrors {
    static Map<String,Object> problem(int status,String code){var p=new LinkedHashMap<String,Object>();p.put("type","about:blank");p.put("title",code);p.put("status",status);p.put("code",code);return p;}
    private ResponseEntity<?> response(int status,String code){return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(problem(status,code));}
    @ExceptionHandler(ReservationFailure.class) ResponseEntity<?> failure(ReservationFailure e){
        var p=problem(e.status(),e.code());if(e.requestId()!=null){p.put("requestId",e.requestId());p.put("stateUrl",InventoryController.path(e.requestId()));}
        return ResponseEntity.status(e.status()).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(p);
    }
    @ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
    ResponseEntity<?> malformed(){return response(400,"VALIDATION_ERROR");}
    @ExceptionHandler(org.springframework.web.HttpMediaTypeNotSupportedException.class)
    ResponseEntity<?> media(){return response(415,"UNSUPPORTED_MEDIA_TYPE");}
    @ExceptionHandler({org.springframework.dao.DataAccessException.class,org.springframework.transaction.TransactionException.class,jakarta.persistence.PersistenceException.class})
    ResponseEntity<?> database(Exception e){
        for(Throwable c=e;c!=null;c=c.getCause())if(c instanceof java.sql.SQLException s && ("55P03".equals(s.getSQLState()) || "40P01".equals(s.getSQLState()) || "57014".equals(s.getSQLState())))return response(503,"DECISION_TEMPORARILY_UNAVAILABLE");
        return response(503,"DATABASE_UNAVAILABLE");
    }
}
