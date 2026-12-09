package it.protoforge.production.application;
import java.util.UUID;
public class MaterialFailure extends RuntimeException {
    public final int status;public final String code;public final UUID orderId,requestId,blockingRequestId;
    public MaterialFailure(int status,String code){this(status,code,null,null,null);}
    public MaterialFailure(int status,String code,UUID orderId,UUID requestId,UUID blocking){super(code);this.status=status;this.code=code;this.orderId=orderId;this.requestId=requestId;this.blockingRequestId=blocking;}
}
