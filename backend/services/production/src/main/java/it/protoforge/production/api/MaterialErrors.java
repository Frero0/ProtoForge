package it.protoforge.production.api;
import it.protoforge.production.application.MaterialFailure;
import java.util.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
@RestControllerAdvice(assignableTypes=MaterialController.class)
@org.springframework.core.annotation.Order(0)
public class MaterialErrors {
    static Map<String,Object> problem(int status,String code){var p=new LinkedHashMap<String,Object>();p.put("type","about:blank");p.put("title",code);p.put("status",status);p.put("code",code);return p;}
    @ExceptionHandler(MaterialFailure.class) ResponseEntity<?> failure(MaterialFailure e){
        var p=problem(e.status,e.code);if(e.requestId!=null){p.put("requestId",e.requestId);p.put("stateUrl",MaterialController.path(e.orderId,e.requestId));}
        if(e.blockingRequestId!=null)p.put("blockingRequestId",e.blockingRequestId);
        return ResponseEntity.status(e.status).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(p);
    }
    @ExceptionHandler({org.springframework.dao.DataAccessException.class,org.springframework.transaction.TransactionException.class,jakarta.persistence.PersistenceException.class})
    ResponseEntity<?> database(Exception e){return ResponseEntity.status(503).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(problem(503,"DATABASE_UNAVAILABLE"));}
}
