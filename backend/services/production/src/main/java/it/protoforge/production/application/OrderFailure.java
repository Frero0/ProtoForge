package it.protoforge.production.application;

public class OrderFailure extends RuntimeException {
    public enum Reason { VALIDATION, REFERENCE, NOT_FOUND, CONFLICT }
    private final Reason reason;
    public OrderFailure(Reason reason) { super(reason.name()); this.reason = reason; }
    public Reason reason() { return reason; }
}
