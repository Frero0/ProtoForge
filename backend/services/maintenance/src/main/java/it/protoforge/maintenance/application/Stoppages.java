package it.protoforge.maintenance.application;

import it.protoforge.maintenance.domain.Stopping.*;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("hasRole('maintenance')")
public class Stoppages {
    /** A machine with its last stoppage, null if it was never stopped. */
    public record MachineView(Machine machine, Stoppage last) {
        public Stoppage open() { return last != null && last.open() ? last : null; }
        /** Null while a stoppage is open: no other can be recorded. */
        public Integer nextNumber() { return open() == null ? Ledger.nextNumber(last) : null; }
    }
    public record History(MachineView machine, List<Stoppage> stoppages) {}

    private final MachineCatalog catalog;
    private final StoppageStore store;
    private final EventOutbox outbox;
    private final Clock clock;
    public Stoppages(MachineCatalog catalog, StoppageStore store, EventOutbox outbox, Clock clock) {
        this.catalog = catalog; this.store = store; this.outbox = outbox; this.clock = clock;
    }

    // Each read is one query, hence one snapshot: no lock and no write.
    @Transactional(readOnly = true)
    public List<MachineView> machines() {
        var last = store.last();
        return catalog.machines().stream().map(m -> new MachineView(m, last.get(m.id()))).toList();
    }

    @Transactional(readOnly = true)
    public History history(String machineId) {
        var machine = known(machineId);
        var stoppages = store.history(machineId);
        return new History(new MachineView(machine, stoppages.isEmpty() ? null : stoppages.getLast()), stoppages);
    }

    // ADR-0008: the fact and its event are saved together; a repetition without effect has no event.
    @Transactional
    public Result stop(String machineId, int number, Report report) {
        known(machineId);
        var result = store.lock(machineId, number).stop(number, report, UUID.randomUUID(), now());
        if (result.recorded()) {
            store.saveStoppage(result.stoppage());
            outbox.append(MaintenanceEvents.machineStopped(UUID.randomUUID(), result.stoppage()));
        }
        return result;
    }

    @Transactional
    public Result restore(String machineId, int number, String workPerformed) {
        known(machineId);
        var result = store.lock(machineId, number).restore(number, workPerformed, now());
        if (result.recorded()) {
            store.saveRestoration(result.stoppage());
            outbox.append(MaintenanceEvents.machineRestored(UUID.randomUUID(), result.stoppage()));
        }
        return result;
    }

    /** Checked before the lock: no row is created for a machine that does not exist. */
    private Machine known(String machineId) {
        return catalog.machines().stream().filter(m -> m.id().equals(machineId)).findFirst()
                .orElseThrow(() -> new Rejected(Refusal.MACHINE_NOT_FOUND));
    }
    private Instant now() { return clock.instant().truncatedTo(ChronoUnit.MICROS); }
}
