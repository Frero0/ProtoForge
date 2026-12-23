package it.protoforge.production.domain;

import java.time.Instant;
import java.util.UUID;

/** Stoppages and restorations known to Production (TSK-12, ADR-0009). Pure rules: no Spring, no persistence. */
public final class MachineStoppages {
    private MachineStoppages() {}

    /** A fact recorded by Maintenance, with the version of the machine that its number gives. */
    public sealed interface Fact {
        String machineId();
        UUID stoppageId();
        int number();
        Instant at();
        long version();
    }
    public record Stopped(String machineId, UUID stoppageId, int number, String reason, Instant at) implements Fact {
        @Override public long version() { return 2L * number - 1; }
    }
    public record Restored(String machineId, UUID stoppageId, int number, Instant at) implements Fact {
        @Override public long version() { return 2L * number; }
    }

    /** Last fact applied to a machine; null for a machine never stopped, which is at version 0. */
    public record State(String machineId, long version, Fact last) {
        public static State initial(String machineId) { return new State(machineId, 0, null); }
        public static State after(Fact fact) { return new State(fact.machineId(), fact.version(), fact); }
        public boolean stopped() { return last instanceof Stopped; }

        /** A restoration must repair the stoppage already applied with the same number; a missing one is accepted. */
        public boolean accepts(Fact fact) {
            return fact.version() > version
                    && !(fact instanceof Restored && last instanceof Stopped s && s.number() == fact.number() && !s.stoppageId().equals(fact.stoppageId()));
        }
    }
}
