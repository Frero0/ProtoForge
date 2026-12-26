package it.protoforge.maintenance.application;

public interface EventOutbox {
    /** Saves the event in the caller's transaction; it is published after the commit, at least once. */
    void append(MaintenanceEvents.Event event);
}
