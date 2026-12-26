package it.protoforge.production;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.*;
import java.util.concurrent.*;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.postgresql.util.PSQLException;

/** Migration and constraints of the work plan on real PostgreSQL, before and independently of the API. */
class WorkPlanDatabaseTests {

    private static String database(String prefix) throws SQLException {
        String name = prefix + "_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        try (var c = PlanningDatabase.admin(); var s = c.createStatement()) { s.execute("CREATE DATABASE " + name + " OWNER production_app"); }
        return name;
    }
    private static Flyway flyway(String db, String target) {
        var f = Flyway.configure().dataSource(PlanningDatabase.url(db), "production_app", "production-test-only")
                .locations("classpath:db/migration");
        if (target != null) f.target(target);
        return f.load();
    }
    private static UUID order(Connection c, String code, int quantity, String... codes) throws SQLException {
        var id = UUID.randomUUID();
        try (var s = c.prepareStatement("INSERT INTO work_orders VALUES (?,?,?,'CREATED',now(),'SPEC-DEMO-026',1,'t','MAT-DEMO-AL','x','QUOTE-DEMO-026','ACCEPTED',?)")) {
            s.setObject(1, id); s.setString(2, code); s.setInt(3, quantity); s.setInt(4, quantity); s.executeUpdate();
        }
        for (int i = 0; i < codes.length; i++) {
            try (var s = c.prepareStatement("INSERT INTO work_order_operations VALUES (?,?,?,?)")) {
                s.setObject(1, id); s.setInt(2, i + 1); s.setString(3, codes[i]); s.setString(4, "Lavorazione " + codes[i]); s.executeUpdate();
            }
        }
        return id;
    }
    private static void exec(Connection c, String sql, Object... args) throws SQLException {
        try (var s = c.prepareStatement(sql)) {
            for (int i = 0; i < args.length; i++) s.setObject(i + 1, args[i]);
            s.executeUpdate();
        }
    }
    private static List<List<Object>> rows(Connection c, String sql) throws SQLException {
        var result = new ArrayList<List<Object>>();
        try (var s = c.createStatement(); var r = s.executeQuery(sql)) {
            int n = r.getMetaData().getColumnCount();
            while (r.next()) { var row = new ArrayList<Object>(); for (int i = 1; i <= n; i++) row.add(r.getObject(i)); result.add(row); }
        }
        return result;
    }
    private static String violation(ThrowingRunnable r) {
        try { r.run(); } catch (SQLException e) {
            var p = (PSQLException) e;
            return p.getSQLState() + ":" + (p.getServerErrorMessage() == null ? "" : p.getServerErrorMessage().getConstraint());
        }
        throw new AssertionError("vincolo non applicato");
    }
    interface ThrowingRunnable { void run() throws SQLException; }

    @Test
    void emptyDatabaseMigratesWithIndexesAndNoData() throws Exception {
        String db = database("plan_empty");
        assertThat(flyway(db, null).migrate().migrationsExecuted).isEqualTo(5);
        try (var c = PlanningDatabase.app(db)) {
            assertThat(rows(c, "SELECT version FROM flyway_schema_history WHERE success ORDER BY installed_rank"))
                    .containsExactly(List.of("1"), List.of("2"), List.of("3"), List.of("4"), List.of("5"));
            assertThat(rows(c, "SELECT indexname, indexdef FROM pg_indexes WHERE tablename='work_plan_operations' AND indexname LIKE 'uq_%' ORDER BY 1"))
                    .extracting(r -> r.get(0) + " " + ((String) r.get(1)).replaceAll(".* USING btree ", ""))
                    .containsExactly("uq_work_plan_machine_assigned (machine_id) WHERE ((status)::text = 'ASSIGNED'::text)",
                            "uq_work_plan_operator_assigned (operator_id) WHERE ((status)::text = 'ASSIGNED'::text)",
                            "uq_work_plan_order_assigned (work_order_id) WHERE ((status)::text = 'ASSIGNED'::text)");
            for (String table : List.of("work_plan_operations", "work_plan_assignments", "work_plan_completions", "machine_states")) {
                assertThat(rows(c, "SELECT count(*) FROM " + table)).containsExactly(List.of(0L));
            }
        }
    }

    @Test
    void upgradeFromPopulatedTsk03And04KeepsEveryRow() throws Exception {
        String db = database("plan_upgrade");
        flyway(db, "2").migrate();
        UUID order;
        try (var c = PlanningDatabase.app(db)) {
            order = order(c, "PF-026", 20, "CUT", "DRILL");
            exec(c, "INSERT INTO material_demands VALUES (?, '{\"demo\":true}')", order);
            exec(c, "INSERT INTO material_attempts VALUES (?,?,?,'RESERVED','{\"status\":\"RESERVED\"}')", UUID.randomUUID(), UUID.randomUUID(), order);
        }
        String dump = "SELECT * FROM work_orders ORDER BY id; SELECT * FROM work_order_operations ORDER BY 1,2; SELECT * FROM material_demands; SELECT * FROM material_attempts";
        List<List<List<Object>>> before = new ArrayList<>();
        try (var c = PlanningDatabase.app(db)) { for (var q : dump.split("; ")) before.add(rows(c, q)); }
        assertThat(flyway(db, null).migrate().migrationsExecuted).isEqualTo(3);
        try (var c = PlanningDatabase.app(db)) {
            for (int i = 0; i < before.size(); i++) assertThat(rows(c, dump.split("; ")[i])).isEqualTo(before.get(i));
            assertThat(rows(c, "SELECT count(*) FROM work_plan_operations")).containsExactly(List.of(0L));
            // Existing orders need no data migration: their plan rows can be created later.
            exec(c, "INSERT INTO work_plan_operations VALUES (?,1,'ASSIGNED',1,'MC-SAW-01','OP-02'), (?,2,'UNASSIGNED',0,NULL,NULL)", order, order);
        }
    }

    /** TSK-10: V4 on a database where TSK-09 already planned and completed work. */
    @Test
    void qualityMigrationKeepsPlansAndOpensNothingForPastCompletions() throws Exception {
        String db = database("plan_quality");
        flyway(db, "3").migrate();
        try (var c = PlanningDatabase.app(db)) {
            var order = order(c, "PF-026", 20, "CUT", "DRILL");
            exec(c, "INSERT INTO material_demands VALUES (?, '{}')", order);
            exec(c, "INSERT INTO material_attempts VALUES (?,?,?,'RESERVED','{\"status\":\"RESERVED\"}')", UUID.randomUUID(), UUID.randomUUID(), order);
            exec(c, "INSERT INTO work_plan_operations VALUES (?,1,'COMPLETED',2,'MC-SAW-01','OP-02'), (?,2,'ASSIGNED',1,'MC-DRL-01','OP-01')", order, order);
            exec(c, "INSERT INTO work_plan_assignments VALUES (?,1,1,'MC-SAW-01','OP-02',now()), (?,2,1,'MC-DRL-01','OP-01',now())", order, order);
            exec(c, "INSERT INTO work_plan_completions VALUES (?,?,1,2,'MC-SAW-01','OP-02',now())", UUID.randomUUID(), order);
        }
        var tables = List.of("work_orders", "work_order_operations", "material_demands", "material_attempts", "work_plan_operations", "work_plan_assignments", "work_plan_completions");
        var before = new ArrayList<List<List<Object>>>();
        try (var c = PlanningDatabase.app(db)) { for (var t : tables) before.add(rows(c, "SELECT * FROM " + t + " ORDER BY 1,2")); }
        assertThat(flyway(db, "4").migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway(db, "4").migrate().migrationsExecuted).as("ripetibile").isZero();
        try (var c = PlanningDatabase.app(db)) {
            for (int i = 0; i < tables.size(); i++) assertThat(rows(c, "SELECT * FROM " + tables.get(i) + " ORDER BY 1,2")).as(tables.get(i)).isEqualTo(before.get(i)).isNotEmpty();
            for (var t : List.of("outbox_events", "inbox_events", "inspected_pieces", "inspection_outcomes", "piece_reworks")) assertThat(rows(c, "SELECT count(*) FROM " + t)).as(t).containsExactly(List.of(0L));
        }
    }

    /** TSK-12: V5 on a database with plans, outcomes and events of TSK-10. */
    @Test
    void stoppageMigrationKeepsEveryRowAndProtectsTheProjection() throws Exception {
        String db = database("plan_stoppages");
        flyway(db, "4").migrate();
        try (var c = PlanningDatabase.app(db)) {
            var order = order(c, "PF-026", 20, "CUT", "DRILL");
            exec(c, "INSERT INTO work_plan_operations VALUES (?,1,'COMPLETED',2,'MC-SAW-01','OP-02'), (?,2,'ASSIGNED',1,'MC-DRL-01','OP-01')", order, order);
            exec(c, "INSERT INTO inspected_pieces VALUES ('PF-026-P001',?,1)", order);
            exec(c, "INSERT INTO inspection_outcomes VALUES (?,'PF-026-P001',1,'ACCEPTED',NULL,now())", UUID.randomUUID());
            exec(c, "INSERT INTO inbox_events VALUES (?,'quality.inspection-recorded','PF-026-P001',1,'APPLIED',now())", UUID.randomUUID());
        }
        var tables = List.of("work_orders", "work_plan_operations", "inspected_pieces", "inspection_outcomes", "inbox_events");
        var before = new ArrayList<List<List<Object>>>();
        try (var c = PlanningDatabase.app(db)) { for (var t : tables) before.add(rows(c, "SELECT * FROM " + t + " ORDER BY 1,2")); }
        assertThat(flyway(db, null).migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway(db, null).migrate().migrationsExecuted).as("ripetibile").isZero();
        try (var c = PlanningDatabase.app(db)) {
            for (int i = 0; i < tables.size(); i++) assertThat(rows(c, "SELECT * FROM " + tables.get(i) + " ORDER BY 1,2")).as(tables.get(i)).isEqualTo(before.get(i)).isNotEmpty();
            assertThat(rows(c, "SELECT count(*) FROM machine_states")).containsExactly(List.of(0L));
            // Odd versions are stoppages, even versions restorations, zero a machine never stopped.
            String row = "INSERT INTO machine_states (machine_id, version, stoppage_id, reason, stopped_at, restored_at) VALUES ('MC-SAW-01',%s)";
            for (String wrong : List.of("0,gen_random_uuid(),'OTHER',now(),NULL", "1,gen_random_uuid(),NULL,now(),NULL", "1,gen_random_uuid(),'OTHER',now(),now()",
                    "2,gen_random_uuid(),'OTHER',now(),NULL", "2,NULL,NULL,NULL,now()", "-1,gen_random_uuid(),'OTHER',now(),NULL")) {
                assertThat(violation(() -> exec(c, row.formatted(wrong)))).as(wrong).isEqualTo("23514:ck_machine_state");
            }
            exec(c, row.formatted("1,gen_random_uuid(),'OTHER',now(),NULL"));
        }
    }

    @Test
    void constraintsProtectOutcomesAndReworks() throws Exception {
        String db = database("plan_outcomes");
        flyway(db, null).migrate();
        try (var c = PlanningDatabase.app(db)) {
            var order = order(c, "PF-A", 20, "CUT");
            exec(c, "INSERT INTO inspected_pieces VALUES ('PF-A-P001',?,1)", order);
            assertThat(violation(() -> exec(c, "INSERT INTO inspected_pieces VALUES ('PF-A-P0001',?,1)", order))).isEqualTo("23505:uq_inspected_piece_number");
            assertThat(violation(() -> exec(c, "INSERT INTO inspected_pieces VALUES ('PF-B-P001',?,1)", UUID.randomUUID()))).isEqualTo("23503:fk_inspected_piece_order");
            String outcome = "INSERT INTO inspection_outcomes VALUES (?,'PF-A-P001',%s,now())", rework = "INSERT INTO piece_reworks VALUES (?,'PF-A-P001',%s)";
            exec(c, outcome.formatted("1,'REJECTED','OTHER'"), UUID.randomUUID());
            assertThat(violation(() -> exec(c, outcome.formatted("1,'ACCEPTED',NULL"), UUID.randomUUID()))).isEqualTo("23505:uq_outcome_number");
            assertThat(violation(() -> exec(c, outcome.formatted("2,'REJECTED',NULL"), UUID.randomUUID()))).isEqualTo("23514:ck_outcome_defect");
            assertThat(violation(() -> exec(c, rework.formatted("2,now(),NULL"), UUID.randomUUID()))).isEqualTo("23503:fk_rework_outcome");
            assertThat(violation(() -> exec(c, rework.formatted("1,now(),now()-interval '1 s'"), UUID.randomUUID()))).isEqualTo("23514:ck_rework_instants");
            exec(c, rework.formatted("1,now(),NULL"), UUID.randomUUID());
            assertThat(violation(() -> exec(c, rework.formatted("1,now(),NULL"), UUID.randomUUID()))).isEqualTo("23505:uq_rework_inspection");
        }
    }

    @Test
    void constraintsRejectInconsistentPlans() throws Exception {
        String db = database("plan_constraints");
        flyway(db, null).migrate();
        try (var c = PlanningDatabase.app(db)) {
            var a = order(c, "PF-A", 20, "CUT", "DRILL");
            var b = order(c, "PF-B", 5, "MILL");
            exec(c, "INSERT INTO work_plan_operations VALUES (?,1,'ASSIGNED',1,'MC-CNC-01','OP-05'), (?,2,'UNASSIGNED',0,NULL,NULL)", a, a);
            exec(c, "INSERT INTO work_plan_operations VALUES (?,1,'UNASSIGNED',0,NULL,NULL)", b);
            assertThat(violation(() -> exec(c, "UPDATE work_plan_operations SET status='ASSIGNED', version=1, machine_id='MC-CNC-01', operator_id='OP-04' WHERE work_order_id=?", b)))
                    .isEqualTo("23505:uq_work_plan_machine_assigned");
            assertThat(violation(() -> exec(c, "UPDATE work_plan_operations SET status='ASSIGNED', version=1, machine_id='MC-CNC-02', operator_id='OP-05' WHERE work_order_id=?", b)))
                    .isEqualTo("23505:uq_work_plan_operator_assigned");
            assertThat(violation(() -> exec(c, "UPDATE work_plan_operations SET status='ASSIGNED', version=1, machine_id='MC-DRL-01', operator_id='OP-01' WHERE work_order_id=? AND sequence=2", a)))
                    .isEqualTo("23505:uq_work_plan_order_assigned");
            assertThat(violation(() -> exec(c, "INSERT INTO work_plan_operations VALUES (?,1,'UNASSIGNED',0,NULL,NULL)", a)))
                    .isEqualTo("23505:pk_work_plan_operations");
            assertThat(violation(() -> exec(c, "INSERT INTO work_plan_operations VALUES (?,3,'UNASSIGNED',0,NULL,NULL)", a)))
                    .isEqualTo("23503:fk_work_plan_operation_snapshot");
            for (String state : List.of("'UNASSIGNED',1,NULL,NULL", "'ASSIGNED',1,NULL,'OP-04'", "'ASSIGNED',0,'MC-CNC-02','OP-04'",
                    "'COMPLETED',1,'MC-CNC-02','OP-04'", "'COMPLETED',2,NULL,NULL", "'DONE',2,'MC-CNC-02','OP-04'")) {
                assertThat(violation(() -> exec(c, "UPDATE work_plan_operations SET (status,version,machine_id,operator_id)=(" + state + ") WHERE work_order_id=?", b)))
                        .isEqualTo("23514:ck_work_plan_operation_state");
            }
            // A completed operation no longer holds its resources.
            exec(c, "UPDATE work_plan_operations SET status='COMPLETED', version=2 WHERE work_order_id=? AND sequence=1", a);
            exec(c, "UPDATE work_plan_operations SET status='ASSIGNED', version=1, machine_id='MC-CNC-01', operator_id='OP-05' WHERE work_order_id=?", b);
            var completion = "INSERT INTO work_plan_completions VALUES (?,?,1,2,'MC-CNC-01','OP-05',now())";
            exec(c, completion, UUID.randomUUID(), a);
            assertThat(violation(() -> exec(c, completion, UUID.randomUUID(), a))).isEqualTo("23505:uq_work_plan_completion_operation");
            exec(c, "INSERT INTO work_plan_assignments VALUES (?,1,1,'MC-CNC-01','OP-05',now())", a);
            assertThat(violation(() -> exec(c, "INSERT INTO work_plan_assignments VALUES (?,1,1,'MC-SAW-01','OP-05',now())", a)))
                    .isEqualTo("23505:pk_work_plan_assignments");
            assertThat(violation(() -> exec(c, "INSERT INTO work_plan_assignments VALUES (?,1,1,'MC-SAW-01','OP-05',now())", UUID.randomUUID())))
                    .isEqualTo("23503:fk_work_plan_assignment_operation");
        }
    }

    /** Two real transactions read the resource as free, meet at a barrier and write: the index picks one winner. */
    @Test
    void concurrentTransactionsCannotHoldTheSameResource() throws Exception {
        String db = database("plan_race");
        flyway(db, null).migrate();
        for (var race : List.of(new String[] {"MC-CNC-01", "OP-02", "MC-CNC-01", "OP-04", "uq_work_plan_machine_assigned"},
                new String[] {"MC-SAW-01", "OP-05", "MC-CNC-01", "OP-05", "uq_work_plan_operator_assigned"})) {
            for (int round = 0; round < 3; round++) {
                UUID a, b;
                try (var c = PlanningDatabase.app(db)) {
                    a = order(c, "PF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(), 20, "CUT");
                    b = order(c, "PF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(), 5, "MILL");
                    exec(c, "INSERT INTO work_plan_operations VALUES (?,1,'UNASSIGNED',0,NULL,NULL), (?,1,'UNASSIGNED',0,NULL,NULL)", a, b);
                }
                var barrier = new CyclicBarrier(2);
                Callable<String> first = writer(db, barrier, a, race[0], race[1]);
                Callable<String> second = writer(db, barrier, b, race[2], race[3]);
                try (var pool = Executors.newFixedThreadPool(2)) {
                    var fa = pool.submit(first); var fb = pool.submit(second);
                    var results = List.of(fa.get(10, TimeUnit.SECONDS), fb.get(10, TimeUnit.SECONDS));
                    assertThat(results).containsExactlyInAnyOrder("committed", "23505:" + race[4]);
                }
                try (var c = PlanningDatabase.app(db)) {
                    assertThat(rows(c, "SELECT count(*) FROM work_plan_operations WHERE status='ASSIGNED' AND work_order_id IN ('" + a + "','" + b + "')"))
                            .containsExactly(List.of(1L));
                    exec(c, "UPDATE work_plan_operations SET status='COMPLETED', version=2 WHERE status='ASSIGNED'");
                }
            }
        }
    }

    private static Callable<String> writer(String db, CyclicBarrier barrier, UUID order, String machine, String operator) {
        return () -> {
            try (var c = PlanningDatabase.app(db)) {
                c.setAutoCommit(false);
                try {
                    var busy = rows(c, "SELECT count(*) FROM work_plan_operations WHERE status='ASSIGNED' AND (machine_id='" + machine + "' OR operator_id='" + operator + "')");
                    assertThat(busy).containsExactly(List.of(0L));
                    barrier.await(5, TimeUnit.SECONDS);
                    exec(c, "UPDATE work_plan_operations SET status='ASSIGNED', version=1, machine_id=?, operator_id=? WHERE work_order_id=?", machine, operator, order);
                    c.commit();
                    return "committed";
                } catch (PSQLException e) {
                    c.rollback();
                    return e.getSQLState() + ":" + e.getServerErrorMessage().getConstraint();
                }
            }
        };
    }
}
