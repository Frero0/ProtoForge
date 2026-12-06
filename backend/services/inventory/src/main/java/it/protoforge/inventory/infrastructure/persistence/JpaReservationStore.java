package it.protoforge.inventory.infrastructure.persistence;
import it.protoforge.inventory.application.*;
import it.protoforge.inventory.domain.Reservation.*;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
@Repository
public class JpaReservationStore implements ReservationStore {
    private final EntityManager em;private final JsonMapper json;
    public JpaReservationStore(EntityManager em,JsonMapper json){this.em=em;this.json=json;}
    @org.springframework.beans.factory.annotation.Value("${materials.db.lock-millis:1000}") private int lockMillis;
    @org.springframework.beans.factory.annotation.Value("${materials.db.statement-millis:2000}") private int statementMillis;
    private void limits(){
        if(lockMillis<1 || statementMillis<1)throw new IllegalStateException("Budget database non valido");
        em.createNativeQuery("SELECT set_config('lock_timeout',:v,true)").setParameter("v",lockMillis+"ms").getSingleResult();
        em.createNativeQuery("SELECT set_config('statement_timeout',:v,true)").setParameter("v",statementMillis+"ms").getSingleResult();
    }
    // Transaction-scoped PostgreSQL locks also serialize identities whose rows do not exist yet.
    // Hash collisions cause extra serialization, never a missed lock; namespaces fix the lock order.
    private void lock(String key){em.createNativeQuery("SELECT pg_advisory_xact_lock(hashtextextended(:k,0))").setParameter("k",key).getSingleResult();}
    private RequestEntity owned(String owner,UUID id){
        var e=em.find(RequestEntity.class,id);
        if(e==null || (owner!=null && !e.owner.equals(owner))) throw new ReservationFailure(404,"REQUEST_NOT_FOUND");return e;
    }
    private Decision decode(RequestEntity e){return json.readValue(e.decision,Decision.class);}
    private void save(RequestEntity e,Decision d){e.decision=json.writeValueAsString(d);e.status=d.status();em.flush();}
    private static Instant now(){return Instant.now().truncatedTo(ChronoUnit.MICROS);}
    @Override @Transactional(timeoutString="${materials.db.transaction-seconds:2}")
    public Result reserve(String owner,UUID id,Request request){
        limits();lock("request:"+id);
        var old=em.find(RequestEntity.class,id);
        if(old!=null){
            if(!old.owner.equals(owner))throw new ReservationFailure(404,"REQUEST_NOT_FOUND");
            if(!json.readValue(old.payload,Request.class).equals(request))throw new ReservationFailure(409,"REQUEST_CONTENT_CONFLICT",id);
            return new Result(decode(old),false);
        }
        lock("order:"+request.workOrderId());
        var stocks=new LinkedHashMap<String,StockEntity>();boolean unusable=false;
        for(var line:request.lines()){
            var stock=em.find(StockEntity.class,line.materialCode(),LockModeType.PESSIMISTIC_WRITE);
            stocks.put(line.materialCode(),stock);
            if(stock==null || !stock.unit.equals(line.unit()))unusable=true;
        }
        String reason=unusable?"MATERIAL_NOT_USABLE":null;UUID blocking=null;
        if(reason==null){
            var active=em.createQuery("select r.id from RequestEntity r where r.workOrderId=:o and r.status='RESERVED'",UUID.class).setParameter("o",request.workOrderId()).getResultList();
            if(!active.isEmpty()){reason="ACTIVE_RESERVATION_EXISTS";blocking=active.getFirst();}
        }
        var shortages=new ArrayList<Shortage>();
        if(reason==null){for(var l:request.lines()){
            var s=stocks.get(l.materialCode());var available=s.onHand.subtract(s.reserved);
            if(available.compareTo(l.amount())<0)shortages.add(new Shortage(l.materialCode(),l.unit(),l.quantity(),available.toPlainString()));
        }if(!shortages.isEmpty())reason="INSUFFICIENT_STOCK";}
        var time=now();var d=new Decision(id,request.workOrderId(),reason==null?"RESERVED":"REJECTED",1,request.lines(),time,time,
            reason==null?UUID.randomUUID():null,reason,shortages.isEmpty()?null:List.copyOf(shortages),blocking);
        if(reason==null)for(var l:request.lines()){var s=stocks.get(l.materialCode());s.reserved=s.reserved.add(l.amount());}
        var e=new RequestEntity();e.id=id;e.owner=owner;e.workOrderId=request.workOrderId();e.payload=json.writeValueAsString(request);
        e.decision=json.writeValueAsString(d);e.status=d.status();em.persist(e);em.flush();
        return new Result(d,true);
    }
    @Override @Transactional(timeoutString="${materials.db.transaction-seconds:2}",readOnly=true)
    public Decision get(String owner,UUID id){limits();return decode(owned(owner,id));}
    @Override @Transactional(timeoutString="${materials.db.transaction-seconds:2}")
    public Decision release(String owner,UUID id){
        limits();lock("request:"+id);var e=owned(owner,id);lock("order:"+e.workOrderId);var d=decode(e);
        if(d.status().equals("RELEASED"))return d;
        if(!d.status().equals("RESERVED"))throw new ReservationFailure(409,"RESERVATION_NOT_ACTIVE",id);
        for(var l:d.lines()){var s=em.find(StockEntity.class,l.materialCode(),LockModeType.PESSIMISTIC_WRITE);s.reserved=s.reserved.subtract(l.amount());}
        var released=d.released(now());save(e,released);return released;
    }
    @Override @Transactional(timeoutString="${materials.db.transaction-seconds:2}",readOnly=true)
    public Stock stock(String code){
        limits();var s=em.find(StockEntity.class,code);if(s==null)throw new ReservationFailure(404,"MATERIAL_NOT_FOUND");
        return new Stock(code,s.unit,s.onHand.toPlainString(),s.reserved.toPlainString(),s.onHand.subtract(s.reserved).toPlainString());
    }
    @Transactional(timeoutString="${materials.db.transaction-seconds:2}")
    public void seed(List<Stock> initial){
        limits();em.createNativeQuery("LOCK TABLE material_stock, reservation_requests IN ACCESS EXCLUSIVE MODE").executeUpdate();
        if(em.createQuery("select count(s) from StockEntity s",Long.class).getSingleResult()!=0 || em.createQuery("select count(r) from RequestEntity r",Long.class).getSingleResult()!=0)
            throw new IllegalStateException("Caricamento demo rifiutato: database non vuoto");
        for(var row:initial){var s=new StockEntity();s.code=row.materialCode();s.unit=row.unit();s.onHand=new java.math.BigDecimal(row.onHand());s.reserved=new java.math.BigDecimal("0.000");em.persist(s);}em.flush();
    }
}
