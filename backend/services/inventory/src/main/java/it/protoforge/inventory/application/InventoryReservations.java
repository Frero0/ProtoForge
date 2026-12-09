package it.protoforge.inventory.application;
import it.protoforge.inventory.domain.Reservation.*;
import it.protoforge.inventory.infrastructure.security.InventoryAccess;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.security.access.prepost.PreAuthorize;
@Service
public class InventoryReservations {
    private final ReservationStore store; private final InventoryAccess access;
    public InventoryReservations(ReservationStore store,InventoryAccess access){this.store=store;this.access=access;}
    @PreAuthorize("@inventoryAccess.allowed(authentication, 'inventory.reserve')")
    public Result reserve(UUID id,Request request){return store.reserve(access.owner(),id,request);}
    @PreAuthorize("@inventoryAccess.read(authentication)")
    public Decision get(UUID id){return store.get(access.readerOwner(),id);}
    @PreAuthorize("@inventoryAccess.allowed(authentication, 'inventory.release')")
    public Decision release(UUID id){return store.release(access.owner(),id);}
    @PreAuthorize("@inventoryAccess.read(authentication)")
    public Stock stock(String code){return store.stock(code);}
}
