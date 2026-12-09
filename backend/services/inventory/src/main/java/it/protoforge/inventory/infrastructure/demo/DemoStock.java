package it.protoforge.inventory.infrastructure.demo;
import it.protoforge.inventory.domain.Reservation.Stock;
import it.protoforge.inventory.infrastructure.persistence.JpaReservationStore;
import java.util.ArrayList;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;
@Component @ConditionalOnProperty(name="inventory.demo.load",havingValue="true")
public class DemoStock implements ApplicationRunner {
    private final JpaReservationStore store;private final JsonMapper json;
    public DemoStock(JpaReservationStore store,JsonMapper json){this.store=store;this.json=json;}
    public void run(ApplicationArguments args)throws Exception{
        try(var in=new ClassPathResource("demo/material-reservations-demo-data.json").getInputStream()){
            var initial=new ArrayList<Stock>();for(var row:json.readTree(in).get("initialStock"))initial.add(json.treeToValue(row,Stock.class));store.seed(initial);
        }
    }
}
