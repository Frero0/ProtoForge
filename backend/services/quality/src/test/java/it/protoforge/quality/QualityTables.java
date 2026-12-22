package it.protoforge.quality;

import org.springframework.jdbc.core.JdbcTemplate;

/** Empties the Quality tables on whichever database the test uses. It never starts a container, so the H2 test runs without Docker. */
final class QualityTables {
    private QualityTables() {}

    /** Each test starts from empty tables. */
    static void clear(JdbcTemplate jdbc) {
        for (String table : new String[] {"completed_reworks", "inspections", "pieces", "lots", "operation_completions", "inbox_events", "outbox_events"}) {
            jdbc.execute("DELETE FROM " + table);
        }
    }
}
