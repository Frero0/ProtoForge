package it.protoforge.production.domain;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import com.fasterxml.jackson.annotation.JsonInclude;
public final class Materials {
    private Materials(){}
    public record Line(String materialCode,String quantity,String unit){public BigDecimal amount(){return new BigDecimal(quantity);}}
    public record Demand(String specificationId,int specificationRevision,int recipeRevision,int orderQuantity,
                         List<Line> perPiece,List<Line> lines,Instant capturedAt){}
    public record Request(UUID workOrderId,String specificationId,int specificationRevision,int recipeRevision,List<Line> lines){}
    public record Shortage(String materialCode,String unit,String requested,String available){}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Decision(UUID requestId,UUID workOrderId,String status,long version,List<Line> lines,Instant createdAt,
                           Instant updatedAt,UUID reservationId,String reasonCode,List<Shortage> shortages,UUID blockingRequestId){}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Attempt(UUID requestId,UUID workOrderId,String intent,String status,long localVersion,Demand demand,
                          Decision lastObserved,String technicalCause,Instant createdAt,Instant updatedAt){
        public boolean terminal(){return status.equals("REJECTED") || status.equals("RELEASED");}
        public Request request(){return new Request(workOrderId,demand.specificationId(),demand.specificationRevision(),demand.recipeRevision(),demand.lines());}
    }
    public record Start(Attempt attempt,boolean send){}
}
