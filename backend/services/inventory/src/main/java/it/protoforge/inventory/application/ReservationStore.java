package it.protoforge.inventory.application;
import it.protoforge.inventory.domain.Reservation.*;
import java.util.UUID;
public interface ReservationStore {
    Result reserve(String owner,UUID id,Request request);
    Decision get(String owner,UUID id);
    Decision release(String owner,UUID id);
    Stock stock(String code);
}
