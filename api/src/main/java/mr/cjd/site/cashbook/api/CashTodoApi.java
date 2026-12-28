package mr.cjd.site.cashbook.api;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Ce que la caisse a « à faire » pour le tableau de bord (SPEC 011, FR-001). */
public interface CashTodoApi {

    /** Dépenses en attente de validation : nombre, montant total en MRU et comptes qui les ont saisies. */
    record PendingExpenses(int count, long amount, List<UUID> authors) {}

    PendingExpenses pendingExpenses();

    /** Opérations rejetées, que le trésorier corrige ou annule. */
    int rejectedCount();

    /** Mois terminé à clôturer : « 2026-09 », nombre d'opérations et écart du dernier contrôle des espèces. */
    record MonthToClose(String month, int operations, Long gap) {}

    Optional<MonthToClose> monthToClose();
}
