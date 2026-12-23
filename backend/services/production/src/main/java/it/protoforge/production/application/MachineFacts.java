package it.protoforge.production.application;

import it.protoforge.production.application.IncomingEvents.*;
import it.protoforge.production.application.IncomingEvents.Unprocessable.Cause;
import it.protoforge.production.domain.MachineStoppages.Fact;
import it.protoforge.production.domain.MachineStoppages.State;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Applies the stoppages and restorations received from Maintenance, in the order of the checks of contracts/events. The
 * version is compared with the projection, common to the two types of event, and not with the inbox, which looks for
 * the last version of one type: an old stoppage would not find the later restoration. Orders, plan and completions are
 * neither read nor changed: the replanning is a decision of a person.
 */
@Service
public class MachineFacts {
    private final EventInbox inbox;
    private final ResourceCatalog catalog;
    private final MachineStates states;
    public MachineFacts(EventInbox inbox, ResourceCatalog catalog, MachineStates states) { this.inbox = inbox; this.catalog = catalog; this.states = states; }

    @Transactional
    public Result apply(Incoming<Fact> event) {
        if (!inbox.claim(event)) return Result.DUPLICATE;
        // Checked before the lock: no row is created for a machine that does not exist.
        consistent(event, catalog.machines().stream().anyMatch(m -> m.id().equals(event.aggregateId())), "macchina");
        var result = applied(event, states.lockForEvent(event.aggregateId()));
        inbox.record(event.eventId(), result);
        return result;
    }

    private Result applied(Incoming<Fact> event, State state) {
        var fact = event.fact();
        if (event.aggregateVersion() < state.version()) return Result.SUPERSEDED;
        if (event.aggregateVersion() == state.version() && fact.equals(state.last())) return Result.ALREADY_APPLIED;
        consistent(event, event.aggregateId().equals(fact.machineId()), "aggregateId");
        consistent(event, event.aggregateVersion() == fact.version(), "aggregateVersion");
        consistent(event, event.occurredAt().equals(fact.at()), "occurredAt");
        consistent(event, event.correlationId().equals(fact.stoppageId()), "correlationId");
        consistent(event, state.accepts(fact), "fatto diverso da quello già ricevuto");
        states.save(State.after(fact));
        return Result.APPLIED;
    }

    private static void consistent(Incoming<Fact> event, boolean condition, String what) {
        if (!condition) throw new Unprocessable(Cause.INCONSISTENT_FACT, event.eventId(), what);
    }
}
