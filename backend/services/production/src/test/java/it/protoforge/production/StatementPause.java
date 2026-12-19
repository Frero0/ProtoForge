package it.protoforge.production;

import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.hibernate.resource.jdbc.spi.StatementInspector;

/**
 * Test hook registered as Hibernate statement inspector: once armed, the thread about to run the selected statement
 * first executes an action, for example a write committed by another transaction. Inert when not armed.
 */
public final class StatementPause implements StatementInspector {
    private record Pause(String fragment, AtomicInteger skip, Runnable action) {}
    private static final AtomicReference<Pause> ARMED = new AtomicReference<>();

    /** Runs the action before the statement containing the fragment, after skipping the first matches. */
    static void arm(String fragment, int skip, Runnable action) { ARMED.set(new Pause(fragment, new AtomicInteger(skip), action)); }
    static boolean armed() { return ARMED.get() != null; }
    static void disarm() { ARMED.set(null); }

    @Override
    public String inspect(String sql) {
        var pause = ARMED.get();
        if (pause != null && sql.contains(pause.fragment()) && pause.skip().getAndDecrement() <= 0 && ARMED.compareAndSet(pause, null)) {
            pause.action().run();
        }
        return sql;
    }
}
