package it.protoforge.inventory.application;
import java.util.*;
public class ReservationFailure extends RuntimeException {
    private final int status;private final String code;private final UUID requestId;
    public ReservationFailure(int status,String code) { this(status,code,null); }
    public ReservationFailure(int status,String code,UUID requestId) { super(code);this.status=status;this.code=code;this.requestId=requestId; }
    public int status(){return status;}public String code(){return code;}public UUID requestId(){return requestId;}
}
