package it.protoforge.inventory.api;
import it.protoforge.inventory.domain.Reservation.*;
import it.protoforge.inventory.application.ReservationFailure;
import tools.jackson.databind.JsonNode;
import java.util.*;
public final class ReservationInput {
    private ReservationInput() {}
    public static ReservationFailure invalid() { return new ReservationFailure(400, "VALIDATION_ERROR"); }
    public static UUID uuid(String s) {
        if (s == null || !s.matches("[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}")) throw invalid();
        return UUID.fromString(s);
    }
    public static String code(String s) { if (s == null || !s.matches("[A-Z0-9][A-Z0-9-]{0,63}")) throw invalid(); return s; }
    private static String text(JsonNode n, String k) {
        var v=n.get(k); if(v==null || !v.isTextual()) throw invalid(); return v.asString();
    }
    private static int positive(JsonNode n,String k) {
        var v=n.get(k); if(v==null || !v.isIntegralNumber() || !v.canConvertToInt() || v.asInt()<1) throw invalid();return v.asInt();
    }
    public static void empty(JsonNode n) { if(n==null || !n.isObject() || n.size()!=0) throw invalid(); }
    public static Request request(JsonNode n) {
        if(n==null || !n.isObject() || n.size()!=5) throw invalid();
        var ls=n.get("lines"); if(ls==null || !ls.isArray() || ls.size()<1 || ls.size()>100) throw invalid();
        var lines=new ArrayList<Line>();var codes=new HashSet<String>();
        for(var l:ls) {
            if(!l.isObject() || l.size()!=3) throw invalid();
            String c=code(text(l,"materialCode")), q=text(l,"quantity"),u=text(l,"unit");
            if(!q.matches("(?:0|[1-9][0-9]{0,14})\\.[0-9]{3}") || q.equals("0.000")
                || !(u.equals("KG") || u.equals("PCE")) || (u.equals("PCE") && !q.endsWith(".000")) || !codes.add(c)) throw invalid();
            lines.add(new Line(c,q,u));
        }
        return new Request(uuid(text(n,"workOrderId")),code(text(n,"specificationId")),positive(n,"specificationRevision"),positive(n,"recipeRevision"),lines);
    }
}
