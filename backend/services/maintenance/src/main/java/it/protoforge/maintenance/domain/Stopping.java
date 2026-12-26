package it.protoforge.maintenance.domain;

import java.time.Instant;
import java.util.UUID;

/** Stoppages and restorations of a machine (TSK-12, ADR-0009). Pure rules: no Spring, no persistence. */
public final class Stopping {
    private Stopping() {}

    public enum StoppageReason { BREAKDOWN, PLANNED_MAINTENANCE, OTHER }

    /** Stable codes of the contract; the API maps them to HTTP statuses. */
    public enum Refusal {
        MACHINE_NOT_FOUND, STOPPAGE_CONFLICT, RESTORATION_CONFLICT, MACHINE_ALREADY_STOPPED, MACHINE_NOT_STOPPED,
        STOPPAGE_NUMBER_UNEXPECTED
    }

    public static final class Rejected extends RuntimeException {
        private final Refusal refusal;
        private final Integer expectedNumber;
        public Rejected(Refusal refusal) { this(refusal, null); }
        Rejected(Refusal refusal, Integer expectedNumber) {
            super(refusal.name(), null, false, false);
            this.refusal = refusal; this.expectedNumber = expectedNumber;
        }
        public Refusal refusal() { return refusal; }
        public Integer expectedNumber() { return expectedNumber; }
    }

    public record Machine(String id, String name) {}

    /** What the person reports; two identical reports with the same number are the same stoppage. */
    public record Report(StoppageReason reason, String description) {}
    public record Restoration(String workPerformed, Instant restoredAt) {}

    /** One record for the stoppage and its repair; restoration is null while the machine is stopped. */
    public record Stoppage(String machineId, int number, UUID id, Report report, Instant stoppedAt, Restoration restoration) {
        public boolean open() { return restoration == null; }
    }

    /** Result of a command: recorded is false for a repetition without effect. */
    public record Result(Stoppage stoppage, boolean recorded) {}

    /** What a command needs to know: the stoppage with the requested number, if any, and the last one of the machine. */
    public record Ledger(String machineId, Stoppage requested, Stoppage last) {
        public static int nextNumber(Stoppage last) { return last == null ? 1 : last.number() + 1; }
        private boolean stopped() { return last != null && last.open(); }

        /** Checks in the precedence order of the contract; the first that decides wins. */
        public Result stop(int number, Report report, UUID id, Instant now) {
            if (requested != null) {
                if (!requested.report().equals(report)) throw new Rejected(Refusal.STOPPAGE_CONFLICT);
                return new Result(requested, false);
            }
            if (stopped()) throw new Rejected(Refusal.MACHINE_ALREADY_STOPPED);
            if (number != nextNumber(last)) throw new Rejected(Refusal.STOPPAGE_NUMBER_UNEXPECTED, nextNumber(last));
            return new Result(new Stoppage(machineId, number, id, report, now, null), true);
        }

        /** A repetition is recognized even when a later stoppage exists. */
        public Result restore(int number, String workPerformed, Instant now) {
            if (requested != null && !requested.open()) {
                if (!requested.restoration().workPerformed().equals(workPerformed)) throw new Rejected(Refusal.RESTORATION_CONFLICT);
                return new Result(requested, false);
            }
            if (!stopped()) throw new Rejected(Refusal.MACHINE_NOT_STOPPED);
            if (number != last.number()) throw new Rejected(Refusal.STOPPAGE_NUMBER_UNEXPECTED, last.number());
            // A clock moved back never makes a restoration precede its stoppage.
            var at = now.isBefore(last.stoppedAt()) ? last.stoppedAt() : now;
            return new Result(new Stoppage(machineId, number, last.id(), last.report(), last.stoppedAt(), new Restoration(workPerformed, at)), true);
        }
    }
}
