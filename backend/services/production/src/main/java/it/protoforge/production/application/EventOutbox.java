package it.protoforge.production.application;

public interface EventOutbox {
    /** Saves the event in the caller's transaction; it is published after the commit, at least once. */
    void append(ProductionEvents.Event event);
}
