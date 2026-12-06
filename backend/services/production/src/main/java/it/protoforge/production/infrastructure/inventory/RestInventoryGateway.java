package it.protoforge.production.infrastructure.inventory;

import it.protoforge.production.application.InventoryGateway;
import it.protoforge.production.domain.Materials.*;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Component
public class RestInventoryGateway implements InventoryGateway {
    private final HttpClient client;
    private final String base,tokenUrl,secret;
    private final JsonMapper json;
    private final int responseMillis,callMillis,tokenMillis;
    public RestInventoryGateway(JsonMapper json,@Value("${inventory.base-url}") String base,
            @Value("${inventory.token-url}") String tokenUrl,@Value("${inventory.client-secret}") String secret,
            @Value("${inventory.http.connect-millis:1000}") int connectMillis,
            @Value("${inventory.http.response-millis:3000}") int responseMillis,
            @Value("${inventory.http.call-millis:5000}") int callMillis,
            @Value("${inventory.http.token-millis:2000}") int tokenMillis){
        this.json=json;this.base=base;this.tokenUrl=tokenUrl;this.secret=secret;
        if(connectMillis<1 || responseMillis<1 || callMillis<1 || tokenMillis<1)throw new IllegalArgumentException("Budget HTTP non valido");
        this.responseMillis=responseMillis;this.callMillis=callMillis;this.tokenMillis=tokenMillis;
        System.setProperty("jdk.httpclient.disableRetryConnect","true");
        client=HttpClient.newBuilder().connectTimeout(Duration.ofMillis(connectMillis)).followRedirects(HttpClient.Redirect.NEVER)
            .version(HttpClient.Version.HTTP_1_1).build();
    }
    // There is no bounded connection pool to acquire: each invocation has its own absolute deadline.
    // Token acquisition is part of the five seconds, with no background refresh or mutating retry.
    private HttpResponse<String> send(HttpRequest.Builder builder,long deadline,int maxMillis)throws Exception{
        long left=Math.min(maxMillis,TimeUnit.NANOSECONDS.toMillis(deadline-System.nanoTime()));
        if(left<=0)throw new TimeoutException();
        var future=client.sendAsync(builder.timeout(Duration.ofMillis(left)).build(),HttpResponse.BodyHandlers.ofString());
        try{return future.get(left,TimeUnit.MILLISECONDS);}catch(Exception e){future.cancel(true);throw e;}
    }
    @Override public Observation reserve(Attempt a){return call(a,"PUT",false);}
    @Override public Observation get(Attempt a){return call(a,"GET",false);}
    @Override public Observation release(Attempt a){return call(a,"PUT",true);}
    private Observation call(Attempt a,String method,boolean release){
        long deadline=System.nanoTime()+TimeUnit.MILLISECONDS.toNanos(callMillis);
        try{
            if(secret.isBlank())return failure("DEPENDENCY_AUTHORIZATION_FAILED");
            String form="grant_type=client_credentials&client_id=protoforge-production-service&client_secret="+URLEncoder.encode(secret,StandardCharsets.UTF_8);
            var token=send(HttpRequest.newBuilder(URI.create(tokenUrl)).header("Content-Type","application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form)),deadline,tokenMillis);
            if(token.statusCode()==401 || token.statusCode()==403 || token.statusCode()==400)return failure("DEPENDENCY_AUTHORIZATION_FAILED");
            if(token.statusCode()!=200)return failure("DEPENDENCY_UNAVAILABLE");
            JsonNode t=json.readTree(token.body());
            if(t==null || !t.path("access_token").isTextual() || t.path("access_token").asString().isBlank())return failure("DEPENDENCY_PROTOCOL_ERROR");
            String path="/api/inventory/reservation-requests/"+a.requestId()+(release?"/release":"");
            var request=HttpRequest.newBuilder(URI.create(base+path)).header("Authorization","Bearer "+t.get("access_token").asString())
                .header("Accept","application/json, application/problem+json");
            if(method.equals("GET"))request.GET();else request.header("Content-Type","application/json")
                .PUT(HttpRequest.BodyPublishers.ofString(release?"{}":json.writeValueAsString(a.request())));
            var response=send(request,deadline,responseMillis);int status=response.statusCode();
            if(status==401 || status==403)return failure("DEPENDENCY_AUTHORIZATION_FAILED");
            if(status>=500)return failure("DEPENDENCY_UNAVAILABLE");
            if(status==404 && method.equals("GET"))return new Observation(null,null,true);
            if(status==400 || status==415)return failure("DEPENDENCY_REJECTED_REQUEST");
            if(response.body().length()>262144)return failure("DEPENDENCY_PROTOCOL_ERROR");
            var body=json.readTree(response.body());String media=response.headers().firstValue("Content-Type").orElse("").split(";")[0];
            if(status==200 || (status==201 && !release && method.equals("PUT"))){
                if(!media.equals("application/json"))return failure("DEPENDENCY_PROTOCOL_ERROR");
                Decision d=validateDecision(body,a);
                if(release && !d.status().equals("RELEASED"))return failure("DEPENDENCY_PROTOCOL_ERROR");
                if(method.equals("PUT") && !release && d.status().equals("REJECTED"))return failure("DEPENDENCY_PROTOCOL_ERROR");
                if(status==201 && !d.status().equals("RESERVED"))return failure("DEPENDENCY_PROTOCOL_ERROR");
                return new Observation(d,null,false);
            }
            if((status==409 || status==422) && !release && method.equals("PUT")){
                String code=text(body,"code");
                if(code.equals("REQUEST_CONTENT_CONFLICT"))return failure("DEPENDENCY_REJECTED_REQUEST");
                if(!media.equals("application/problem+json"))throw new IllegalArgumentException();
                fields(body,Set.of("type","title","status","code","requestId","stateUrl","decision"),Set.of("shortages","blockingRequestId","detail","instance"));
                if(!URI.create(text(body,"type")).isAbsolute() || text(body,"title").isEmpty() || integer(body,"status")!=status
                    || !uuid(text(body,"requestId")).equals(a.requestId()) || !text(body,"stateUrl").equals(path))throw new IllegalArgumentException();
                var d=validateDecision(body.get("decision"),a);
                if(!d.status().equals("REJECTED") || !code.equals(d.reasonCode()) || (code.equals("MATERIAL_NOT_USABLE")?422:409)!=status)throw new IllegalArgumentException();
                if(d.shortages()!=null && !json.valueToTree(d.shortages()).equals(body.get("shortages")))throw new IllegalArgumentException();
                if(d.blockingRequestId()!=null && !d.blockingRequestId().equals(uuid(text(body,"blockingRequestId"))))throw new IllegalArgumentException();
                if(body.has("shortages") && d.shortages()==null || body.has("blockingRequestId") && d.blockingRequestId()==null)throw new IllegalArgumentException();
                return new Observation(d,null,false);
            }
            return failure("DEPENDENCY_PROTOCOL_ERROR");
        }catch(Exception e){
            Throwable cause=e;while(cause.getCause()!=null)cause=cause.getCause();
            if(cause instanceof TimeoutException || cause instanceof HttpTimeoutException)return failure("DEPENDENCY_TIMEOUT");
            if(cause instanceof java.io.IOException)return failure("DEPENDENCY_UNAVAILABLE");
            if(cause instanceof InterruptedException){Thread.currentThread().interrupt();return failure("DEPENDENCY_UNAVAILABLE");}
            return failure("DEPENDENCY_PROTOCOL_ERROR");
        }
    }
    private static Observation failure(String cause){return new Observation(null,cause,false);}
    private static void fields(JsonNode n,Set<String> required,Set<String> optional){
        if(n==null || !n.isObject())throw new IllegalArgumentException();
        for(String k:required)if(!n.has(k) || n.get(k).isNull())throw new IllegalArgumentException();
        for(String k:n.propertyNames())if(!required.contains(k) && !optional.contains(k))throw new IllegalArgumentException();
    }
    private static String text(JsonNode n,String k){var v=n.get(k);if(v==null || !v.isTextual())throw new IllegalArgumentException();return v.asString();}
    private static long integer(JsonNode n,String k){var v=n.get(k);if(v==null || !v.isIntegralNumber() || !v.canConvertToLong())throw new IllegalArgumentException();return v.asLong();}
    private static UUID uuid(String s){if(!s.matches("[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}"))throw new IllegalArgumentException();return UUID.fromString(s);}
    private static Instant instant(String s){if(!s.endsWith("Z"))throw new IllegalArgumentException();return Instant.parse(s);}
    private static BigDecimal amount(String q,String unit,boolean zero){
        if(!q.matches("(?:0|[1-9][0-9]{0,14})\\.[0-9]{3}") || (!zero && q.equals("0.000")) || (!unit.equals("PCE") && !unit.equals("KG"))
            || (unit.equals("PCE") && !q.endsWith(".000")))throw new IllegalArgumentException();return new BigDecimal(q);
    }
    private Decision validateDecision(JsonNode n,Attempt a){
        fields(n,Set.of("requestId","workOrderId","status","version","lines","createdAt","updatedAt"),Set.of("reservationId","reasonCode","shortages","blockingRequestId"));
        var requestId=uuid(text(n,"requestId"));var orderId=uuid(text(n,"workOrderId"));
        if(!requestId.equals(a.requestId()) || !orderId.equals(a.workOrderId()))throw new IllegalArgumentException();
        var ls=n.get("lines");if(!ls.isArray() || ls.size()!=a.demand().lines().size())throw new IllegalArgumentException();
        var lines=new ArrayList<Line>();String last="";
        for(var l:ls){fields(l,Set.of("materialCode","quantity","unit"),Set.of());String code=text(l,"materialCode"),q=text(l,"quantity"),u=text(l,"unit");
            if(!code.matches("[A-Z0-9][A-Z0-9-]{0,63}") || code.compareTo(last)<=0)throw new IllegalArgumentException();last=code;amount(q,u,false);lines.add(new Line(code,q,u));}
        if(!lines.equals(a.demand().lines()))throw new IllegalArgumentException();
        String status=text(n,"status");long version=integer(n,"version");
        if(!Set.of("RESERVED","REJECTED","RELEASED").contains(status) || version!=(status.equals("RELEASED")?2:1))throw new IllegalArgumentException();
        var created=instant(text(n,"createdAt"));var updated=instant(text(n,"updatedAt"));
        if(updated.isBefore(created) || (!status.equals("RELEASED") && !updated.equals(created)))throw new IllegalArgumentException();
        UUID reservationId=null,blocking=null;String reason=null;List<Shortage> shortages=null;
        if(status.equals("REJECTED")){
            if(n.has("reservationId"))throw new IllegalArgumentException();reason=text(n,"reasonCode");
            if(!Set.of("INSUFFICIENT_STOCK","MATERIAL_NOT_USABLE","ACTIVE_RESERVATION_EXISTS").contains(reason))throw new IllegalArgumentException();
            if(reason.equals("ACTIVE_RESERVATION_EXISTS")){blocking=uuid(text(n,"blockingRequestId"));if(blocking.equals(requestId))throw new IllegalArgumentException();}
            else if(n.has("blockingRequestId"))throw new IllegalArgumentException();
            if(reason.equals("INSUFFICIENT_STOCK")){
                var ss=n.get("shortages");if(ss==null || !ss.isArray() || ss.size()<1 || ss.size()>100)throw new IllegalArgumentException();
                var out=new ArrayList<Shortage>();String previous="";
                for(var s:ss){fields(s,Set.of("materialCode","unit","requested","available"),Set.of());
                    String c=text(s,"materialCode"),u=text(s,"unit"),q=text(s,"requested"),v=text(s,"available");
                    if(c.compareTo(previous)<=0 || !lines.contains(new Line(c,q,u)) || amount(v,u,true).compareTo(amount(q,u,false))>=0)throw new IllegalArgumentException();
                    previous=c;out.add(new Shortage(c,u,q,v));}shortages=List.copyOf(out);
            }else if(n.has("shortages"))throw new IllegalArgumentException();
        }else{
            reservationId=uuid(text(n,"reservationId"));if(n.has("reasonCode") || n.has("shortages") || n.has("blockingRequestId"))throw new IllegalArgumentException();
        }
        return new Decision(requestId,orderId,status,version,List.copyOf(lines),created,updated,reservationId,reason,shortages,blocking);
    }
}
