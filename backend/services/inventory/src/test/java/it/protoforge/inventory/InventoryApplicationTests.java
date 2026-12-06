package it.protoforge.inventory;

import it.protoforge.inventory.application.InventoryReservations;
import it.protoforge.inventory.api.ReservationInput;
import it.protoforge.inventory.domain.Reservation.*;
import it.protoforge.inventory.infrastructure.persistence.JpaReservationStore;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.json.JsonMapper;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties={"inventory.service-subject=registered-account", "spring.security.oauth2.resourceserver.jwt.issuer-uri=https://issuer.example.invalid", "spring.security.oauth2.resourceserver.jwt.jwk-set-uri=https://issuer.example.invalid/jwks"})
class InventoryApplicationTests {
    static final PostgreSQLContainer DB=new PostgreSQLContainer("postgres:18.7");
    static { DB.start(); }
    @DynamicPropertySource static void properties(DynamicPropertyRegistry r){
        r.add("spring.datasource.url",DB::getJdbcUrl);r.add("spring.datasource.username",DB::getUsername);r.add("spring.datasource.password",DB::getPassword);
    }
    @Autowired InventoryReservations reservations;
    @Autowired JpaReservationStore store;
    @Autowired JsonMapper json;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
    @BeforeEach void stock(){jdbc.update("DELETE FROM reservation_requests");jdbc.update("DELETE FROM material_stock");store.seed(List.of(new Stock("MAT-DEMO-AL","PCE","30.000","0.000","30.000"),new Stock("MAT-DEMO-AUX","KG","10.000","0.000","10.000")));}
    @AfterEach void clear(){SecurityContextHolder.clearContext();}
    @AfterAll static void stop(){DB.stop();}
    private void login(String client,String subject,String claim,String role){
        var b=Jwt.withTokenValue("method-test").header("alg","RS256").subject(subject).claim("azp",client).issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(60));
        if(claim.equals("resource_access"))b.claim(claim,Map.of("protoforge-inventory",Map.of("roles",List.of(role))));
        else b.claim(claim,Map.of("roles",List.of(role)));
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(b.build()));
    }
    private Request request(){return new Request(UUID.randomUUID(),"SPEC-DEMO-026",1,1,List.of(new Line("MAT-DEMO-AL","20.000","PCE"),new Line("MAT-DEMO-AUX","2.500","KG")));}
    @Test void methodAuthorizationRequiresClientSubjectAndCorrectClaim(){
        UUID id=UUID.randomUUID();var request=request();
        assertThatThrownBy(()->reservations.reserve(id,request)).hasRootCauseInstanceOf(org.springframework.security.authentication.AuthenticationCredentialsNotFoundException.class);
        for(var bad:List.of(List.of("other","registered-account","resource_access","inventory.reserve"),List.of("protoforge-production-service","other","resource_access","inventory.reserve"),List.of("protoforge-production-service","registered-account","realm_access","inventory.reserve"),List.of("protoforge-postman","human","realm_access","inventory"))){
            login(bad.get(0),bad.get(1),bad.get(2),bad.get(3));assertThatThrownBy(()->reservations.reserve(id,request)).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        }
        login("protoforge-production-service","registered-account","resource_access","inventory.reserve");assertThat(reservations.reserve(id,request).decision().status()).isEqualTo("RESERVED");
        assertThatThrownBy(()->reservations.release(id)).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        login("protoforge-production-service","registered-account","resource_access","inventory.read");assertThat(reservations.get(id).requestId()).isEqualTo(id);
        assertThatThrownBy(()->reservations.reserve(UUID.randomUUID(),request)).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        login("protoforge-postman","human","realm_access","inventory");assertThat(reservations.get(id).status()).isEqualTo("RESERVED");
        login("protoforge-production-service","registered-account","resource_access","inventory.release");assertThat(reservations.release(id).status()).isEqualTo("RELEASED");
    }
    @Test void concurrentDuplicateAndReleaseUseOneCommit()throws Exception{
        var id=UUID.randomUUID();var request=request();var barrier=new CyclicBarrier(2);
        try(var executor=Executors.newFixedThreadPool(2)){
            Callable<Result> job=()->{barrier.await();return store.reserve("owner",id,request);};
            var a=executor.submit(job);var b=executor.submit(job);var x=a.get();var y=b.get();assertThat(x.created()).isNotEqualTo(y.created());assertThat(x.decision()).isEqualTo(y.decision());
            assertThat(store.stock("MAT-DEMO-AL").reserved()).isEqualTo("20.000");
            Callable<Decision> release=()->{barrier.await();return store.release("owner",id);};
            var c=executor.submit(release);var d=executor.submit(release);assertThat(c.get()).isEqualTo(d.get());
            assertThat(store.stock("MAT-DEMO-AL").reserved()).isEqualTo("0.000");assertThat(store.reserve("owner",id,request).decision().status()).isEqualTo("RELEASED");
        }
    }
    @Test void multilineRejectionRollsBackEveryStockAndRetainsDecision(){
        jdbc.update("UPDATE material_stock SET on_hand=2 WHERE material_code='MAT-DEMO-AUX'");var id=UUID.randomUUID();var request=request();var rejected=store.reserve("owner",id,request).decision();
        assertThat(rejected.status()).isEqualTo("REJECTED");assertThat(rejected.reasonCode()).isEqualTo("INSUFFICIENT_STOCK");
        assertThat(store.stock("MAT-DEMO-AL").reserved()).isEqualTo("0.000");
        jdbc.update("UPDATE material_stock SET on_hand=10 WHERE material_code='MAT-DEMO-AUX'");assertThat(store.reserve("owner",id,request).decision()).isEqualTo(rejected);
    }
    @Test void canonicalInputRejectsFractionsTrailingCharactersAndDuplicateCodes(){
        String valid="{\"workOrderId\":\""+UUID.randomUUID()+"\",\"specificationId\":\"SPEC-DEMO-026\",\"specificationRevision\":1,\"recipeRevision\":1,\"lines\":[{\"materialCode\":\"MAT-DEMO-AL\",\"quantity\":\"1.000\",\"unit\":\"PCE\"}]}";
        assertThat(ReservationInput.request(json.readTree(valid)).lines()).hasSize(1);
        for(String q:List.of("0.125","0.000","1.000\\n","1.000\\r\\n","1.000 ","1.000\\t","1000000000000000.000"))assertThatThrownBy(()->ReservationInput.request(json.readTree(valid.replace("1.000",q)))).isInstanceOf(it.protoforge.inventory.application.ReservationFailure.class);
    }
}
