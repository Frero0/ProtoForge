package it.protoforge.production.application;

import it.protoforge.production.application.IncomingEvents.Incoming;
import it.protoforge.production.application.IncomingEvents.Result;
import java.util.OptionalLong;
import java.util.UUID;

public interface EventInbox {
    /** Takes the event for this transaction; false if already processed. Waits for a concurrent transaction on the same event. */
    boolean claim(Incoming<?> event);
    /** Highest version processed for the same aggregate, the claimed event excluded. */
    OptionalLong lastVersion(Incoming<?> event);
    void record(UUID eventId, Result result);
}
