package it.protoforge.maintenance.application;

import it.protoforge.maintenance.domain.Stopping.Ledger;
import it.protoforge.maintenance.domain.Stopping.Stoppage;
import java.util.List;
import java.util.Map;

public interface StoppageStore {
    /**
     * Locks the machine until the end of the transaction, then reads what the command needs. The row to lock is
     * created now if the machine was never stopped; a refused command rolls it back.
     */
    Ledger lock(String machineId, int number);
    void saveStoppage(Stoppage stoppage);
    void saveRestoration(Stoppage stoppage);

    /** The last stoppage of every machine that had one. */
    Map<String, Stoppage> last();
    /** Every stoppage of the machine, by number. */
    List<Stoppage> history(String machineId);
}
