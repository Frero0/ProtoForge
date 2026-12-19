package it.protoforge.production.infrastructure.persistence;
import it.protoforge.production.application.*;
import it.protoforge.production.domain.Materials.*;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
@Repository
public class JpaMaterialStore implements MaterialStore {
    private final EntityManager em;private final JsonMapper json;private final DemandRecipes recipes;
    public JpaMaterialStore(EntityManager em,JsonMapper json,DemandRecipes recipes){this.em=em;this.json=json;this.recipes=recipes;}
    @org.springframework.beans.factory.annotation.Value("${materials.db.lock-millis:1000}") private int lockMillis;
    @org.springframework.beans.factory.annotation.Value("${materials.db.statement-millis:2000}") private int statementMillis;
    private void limits(){
        if(lockMillis<1 || statementMillis<1)throw new IllegalStateException("Budget database non valido");
        em.createNativeQuery("SELECT set_config('lock_timeout',:v,true)").setParameter("v",lockMillis+"ms").getSingleResult();
        em.createNativeQuery("SELECT set_config('statement_timeout',:v,true)").setParameter("v",statementMillis+"ms").getSingleResult();
    }
    private void lockKey(UUID key){em.createNativeQuery("SELECT pg_advisory_xact_lock(hashtextextended(:k,0))").setParameter("k","material-key:"+key).getSingleResult();}
    private OrderEntity order(UUID id){var o=em.find(OrderEntity.class,id,LockModeType.PESSIMISTIC_WRITE);if(o==null)throw new MaterialFailure(404,"ORDER_NOT_FOUND");return o;}
    private MaterialAttemptEntity entity(UUID order,UUID request){
        var e=em.find(MaterialAttemptEntity.class,request);if(e==null || !e.orderId.equals(order))throw new MaterialFailure(404,"REQUEST_NOT_FOUND");return e;
    }
    private Attempt state(MaterialAttemptEntity e){return json.readValue(e.state,Attempt.class);}
    private void save(MaterialAttemptEntity e,Attempt a){e.state=json.writeValueAsString(a);e.status=a.status();em.flush();}
    private static Instant now(){return Instant.now().truncatedTo(ChronoUnit.MICROS);}
    @Override @Transactional(timeoutString="${materials.db.transaction-seconds:2}")
    public Start begin(UUID orderId,UUID key){
        limits();lockKey(key);
        var byKey=em.createQuery("select a from MaterialAttemptEntity a where a.clientKey=:k",MaterialAttemptEntity.class).setParameter("k",key).getResultList();
        if(!byKey.isEmpty()){
            var e=byKey.getFirst();if(!e.orderId.equals(orderId))throw new MaterialFailure(409,"IDEMPOTENCY_KEY_REUSED",e.orderId,e.id,null);
            return new Start(state(e),false);
        }
        var o=order(orderId);
        var active=em.createQuery("select a from MaterialAttemptEntity a where a.orderId=:o and a.status not in ('REJECTED','RELEASED')",MaterialAttemptEntity.class).setParameter("o",orderId).getResultList();
        if(!active.isEmpty()){var b=active.getFirst();throw new MaterialFailure(409,"ACTIVE_RESERVATION_EXISTS",orderId,b.id,b.id);}
        var snapshot=em.find(DemandEntity.class,orderId);Demand demand;
        if(snapshot==null){demand=recipes.capture(o.toDomain());snapshot=new DemandEntity();snapshot.orderId=orderId;snapshot.snapshot=json.writeValueAsString(demand);em.persist(snapshot);}
        else demand=json.readValue(snapshot.snapshot,Demand.class);
        var time=now();var id=UUID.randomUUID();var attempt=new Attempt(id,orderId,"RESERVE","PENDING",1,demand,null,null,time,time);
        var e=new MaterialAttemptEntity();e.id=id;e.clientKey=key;e.orderId=orderId;e.status="PENDING";e.state=json.writeValueAsString(attempt);em.persist(e);em.flush();return new Start(attempt,true);
    }
    @Override @Transactional(timeoutString="${materials.db.transaction-seconds:2}",readOnly=true)
    public Attempt get(UUID orderId,UUID id){
        limits();if(em.find(OrderEntity.class,orderId)==null)throw new MaterialFailure(404,"ORDER_NOT_FOUND");return state(entity(orderId,id));
    }
    @Override @Transactional(timeoutString="${materials.db.transaction-seconds:2}")
    public Start release(UUID orderId,UUID id){
        limits();order(orderId);var e=entity(orderId,id);var a=state(e);
        if(a.status().equals("RELEASED") || a.status().equals("RELEASE_PENDING"))return new Start(a,false);
        if(!a.status().equals("RESERVED"))throw new MaterialFailure(409,"RESERVATION_NOT_ACTIVE",orderId,id,null);
        // ADR-0007: under the same order lock as assignments, before saving the RELEASE intent and without network.
        if(((Number)em.createNativeQuery("SELECT count(*) FROM work_plan_operations WHERE work_order_id=:o AND status IN ('ASSIGNED','COMPLETED')")
            .setParameter("o",orderId).getSingleResult()).longValue()>0)throw new MaterialFailure(409,"RESERVATION_IN_USE",orderId,id,null);
        var next=new Attempt(id,orderId,"RELEASE","RELEASE_PENDING",a.localVersion()+1,a.demand(),a.lastObserved(),null,a.createdAt(),now());save(e,next);return new Start(next,true);
    }
    @Override @Transactional(timeoutString="${materials.db.transaction-seconds:2}")
    public Attempt observe(Attempt expected,Decision d,String cause){
        limits();order(expected.workOrderId());var e=entity(expected.workOrderId(),expected.requestId());var a=state(e);
        // A network response can arrive after a concurrent release or reconciliation committed.
        if(a.localVersion()!=expected.localVersion() || a.terminal())return a;
        var previous=a.lastObserved();
        if(d!=null && previous!=null){
            if(d.version()<previous.version())return a;
            if(!d.createdAt().equals(previous.createdAt()) || !Objects.equals(d.reservationId(),previous.reservationId())
                || (d.version()==previous.version() && !d.equals(previous)) || (previous.status().equals("RESERVED") && d.status().equals("REJECTED"))){d=null;cause="DEPENDENCY_PROTOCOL_ERROR";}
        }
        if(d!=null && a.intent().equals("RELEASE") && !d.status().equals("RELEASED")){d=null;cause="DEPENDENCY_PROTOCOL_ERROR";}
        String status=d!=null?d.status():(a.intent().equals("RELEASE")?"RELEASE_PENDING":"UNKNOWN");
        String intent=status.equals("RELEASED")?"RELEASE":a.intent();
        var next=new Attempt(a.requestId(),a.workOrderId(),intent,status,a.localVersion()+1,a.demand(),d!=null?d:previous,d!=null?null:cause,a.createdAt(),now());save(e,next);return next;
    }
}
