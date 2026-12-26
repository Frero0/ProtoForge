package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Two transactions that really overlap, in a known order: the first stops right before the given statement, the second
 * starts then. The first goes on only when PostgreSQL reports a blocked transaction, or when the second ended without waiting.
 */
record Overlap<T>(T first, T second, boolean waited) {
    static <T> Overlap<T> of(String pausedBefore, Callable<T> first, Callable<T> second) throws Exception {
        var reached = new CountDownLatch(1); var resume = new CountDownLatch(1);
        StatementPause.arm(pausedBefore, 0, () -> {
            reached.countDown();
            try { assertThat(resume.await(20, TimeUnit.SECONDS)).isTrue(); } catch (InterruptedException e) { throw new IllegalStateException(e); }
        });
        try (var c = PlanningDatabase.app("production"); var pool = Executors.newFixedThreadPool(2)) {
            try {
                var a = pool.submit(first);
                assertThat(reached.await(10, TimeUnit.SECONDS)).as("la prima transazione è aperta").isTrue();
                var b = pool.submit(second);
                long limit = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
                while (!b.isDone() && !blocked(c)) {
                    assertThat(System.nanoTime()).as("la seconda transazione attende o termina").isLessThan(limit);
                    Thread.sleep(2);
                }
                boolean waited = !b.isDone();
                resume.countDown();
                return new Overlap<>(a.get(15, TimeUnit.SECONDS), b.get(15, TimeUnit.SECONDS), waited);
            } finally { resume.countDown(); }
        }
    }

    private static boolean blocked(java.sql.Connection c) throws Exception {
        try (var s = c.createStatement(); var r = s.executeQuery("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND cardinality(pg_blocking_pids(pid)) > 0")) {
            r.next();
            return r.getInt(1) > 0;
        }
    }
}
