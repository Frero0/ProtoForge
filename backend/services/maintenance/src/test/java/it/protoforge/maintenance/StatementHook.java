package it.protoforge.maintenance;

import java.util.concurrent.atomic.AtomicReference;
import java.util.function.UnaryOperator;
import org.hibernate.resource.jdbc.spi.StatementInspector;

/**
 * Test hook registered as Hibernate statement inspector. It can stop a transaction right before one of its statements,
 * so that another one really overlaps it, and rewrite the SQL, to show that a race fails without its lock.
 */
public final class StatementHook implements StatementInspector {
    private record Pause(String fragment, Runnable action) {}
    private static final AtomicReference<Pause> PAUSE = new AtomicReference<>();
    private static volatile UnaryOperator<String> rewriting = UnaryOperator.identity();

    /** Once, in the first transaction that is about to run a statement containing the fragment. */
    static void before(String fragment, Runnable action) { PAUSE.set(new Pause(fragment, action)); }
    static void rewrite(UnaryOperator<String> rule) { rewriting = rule; }
    static void clear() { PAUSE.set(null); rewriting = UnaryOperator.identity(); }

    @Override
    public String inspect(String sql) {
        var pause = PAUSE.get();
        if (pause != null && sql.contains(pause.fragment()) && PAUSE.compareAndSet(pause, null)) pause.action().run();
        return rewriting.apply(sql);
    }
}
