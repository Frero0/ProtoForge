package it.protoforge.production;

import it.protoforge.production.application.InventoryGateway;
import it.protoforge.production.domain.Materials.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Inventory stand-in for the HTTP tests: initial stock of the TSK-04 dataset, controlled faults and a call counter.
 * The real Inventory service is exercised by tools/testing/work-planning-distributed.py.
 */
class FakeInventory implements InventoryGateway {
    private static final Map<String, BigDecimal> INITIAL = Map.of(
            "MAT-DEMO-AL", new BigDecimal("30.000"), "MAT-DEMO-ST", new BigDecimal("10.000"), "MAT-DEMO-AUX", new BigDecimal("10.000"));
    final AtomicInteger calls = new AtomicInteger();
    private final Map<UUID, Decision> decisions = new ConcurrentHashMap<>();
    volatile String reserveFault, releaseFault;
    volatile CountDownLatch entered = new CountDownLatch(1), resume = new CountDownLatch(0);

    synchronized void reset() {
        decisions.clear(); reserveFault = null; releaseFault = null;
        entered = new CountDownLatch(1); resume = new CountDownLatch(0);
    }

    /** Available quantity as Inventory would report it, e.g. "10.000". */
    synchronized String available(String material) {
        var reserved = BigDecimal.ZERO;
        for (var d : decisions.values()) {
            if (!d.status().equals("RESERVED")) continue;
            for (var l : d.lines()) if (l.materialCode().equals(material)) reserved = reserved.add(l.amount());
        }
        return INITIAL.get(material).subtract(reserved).setScale(3).toPlainString();
    }

    @Override public Observation reserve(Attempt a) {
        calls.incrementAndGet();
        if ("hold".equals(reserveFault)) {
            entered.countDown();
            try { resume.await(10, TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }
        if ("unavailable".equals(reserveFault)) return new Observation(null, "DEPENDENCY_UNAVAILABLE", false);
        synchronized (this) {
            var existing = decisions.get(a.requestId());
            if (existing != null) return new Observation(existing, null, false);
            var now = Instant.now().truncatedTo(ChronoUnit.MICROS);
            var lines = a.demand().lines();
            var shortages = new ArrayList<Shortage>();
            for (var l : lines) {
                var free = new BigDecimal(available(l.materialCode()));
                if (free.compareTo(l.amount()) < 0) shortages.add(new Shortage(l.materialCode(), l.unit(), l.quantity(), free.toPlainString()));
            }
            var d = shortages.isEmpty()
                    ? new Decision(a.requestId(), a.workOrderId(), "RESERVED", 1, lines, now, now, UUID.randomUUID(), null, null, null)
                    : new Decision(a.requestId(), a.workOrderId(), "REJECTED", 1, lines, now, now, null, "INSUFFICIENT_STOCK", List.copyOf(shortages), null);
            decisions.put(a.requestId(), d);
            return new Observation(d, null, false);
        }
    }

    @Override public Observation get(Attempt a) {
        calls.incrementAndGet();
        var d = decisions.get(a.requestId());
        return d == null ? new Observation(null, null, true) : new Observation(d, null, false);
    }

    @Override public synchronized Observation release(Attempt a) {
        calls.incrementAndGet();
        if ("unavailable".equals(releaseFault)) return new Observation(null, "DEPENDENCY_UNAVAILABLE", false);
        var d = decisions.get(a.requestId());
        if (d.status().equals("RESERVED")) {
            d = new Decision(d.requestId(), d.workOrderId(), "RELEASED", 2, d.lines(), d.createdAt(),
                    Instant.now().truncatedTo(ChronoUnit.MICROS), d.reservationId(), null, null, null);
            decisions.put(a.requestId(), d);
        }
        return new Observation(d, null, false);
    }
}
