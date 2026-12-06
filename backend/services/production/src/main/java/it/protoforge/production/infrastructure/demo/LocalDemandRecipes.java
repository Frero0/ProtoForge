package it.protoforge.production.infrastructure.demo;
import it.protoforge.production.application.*;
import it.protoforge.production.domain.WorkOrder;
import it.protoforge.production.domain.Materials.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
@Component
public class LocalDemandRecipes implements DemandRecipes {
    private final JsonNode data;
    public LocalDemandRecipes(JsonMapper mapper)throws Exception{
        try(var in=new ClassPathResource("demo/material-reservations-demo-data.json").getInputStream()){data=mapper.readTree(in);}
    }
    @Override public Demand capture(WorkOrder order){
        var spec=order.specification();int revision=0;
        for(var b:data.get("recipeBindings"))if(b.get("specificationId").asString().equals(spec.id()) && b.get("specificationRevision").asInt()==spec.revision())revision=b.get("recipeRevision").asInt();
        JsonNode recipe=null;
        for(var b:data.get("recipes"))if(b.get("specificationId").asString().equals(spec.id()) && b.get("specificationRevision").asInt()==spec.revision() && b.get("recipeRevision").asInt()==revision)recipe=b;
        if(recipe==null)throw new MaterialFailure(422,"DEMAND_NOT_DEFINED");
        var perPiece=new ArrayList<Line>();var totals=new ArrayList<Line>();var codes=new HashSet<String>();boolean main=false;
        for(var l:recipe.get("perPiece")){
            String c=l.get("materialCode").asString(),q=l.get("quantity").asString(),u=l.get("unit").asString();
            if(!codes.add(c) || !q.matches("(?:0|[1-9][0-9]{0,14})\\.[0-9]{3}") || new BigDecimal(q).signum()<=0 || !(u.equals("KG") || u.equals("PCE")) || (u.equals("PCE") && !q.endsWith(".000")))throw new MaterialFailure(422,"DEMAND_OUT_OF_RANGE");
            main |= c.equals(spec.materialCode());var amount=new BigDecimal(q).multiply(BigDecimal.valueOf(order.quantity()));
            if(amount.compareTo(new BigDecimal("999999999999999.999"))>0)throw new MaterialFailure(422,"DEMAND_OUT_OF_RANGE");
            perPiece.add(new Line(c,q,u));totals.add(new Line(c,amount.toPlainString(),u));
        }
        if(!main || perPiece.isEmpty() || perPiece.size()>100)throw new MaterialFailure(422,"DEMAND_NOT_DEFINED");
        var sorter=Comparator.comparing(Line::materialCode);perPiece.sort(sorter);totals.sort(sorter);
        return new Demand(spec.id(),spec.revision(),revision,order.quantity(),List.copyOf(perPiece),List.copyOf(totals),Instant.now().truncatedTo(ChronoUnit.MICROS));
    }
}
