package mr.cjd.site.cashbook.api;

import java.util.Collection;
import java.util.UUID;

/**
 * Reçus de cotisation manquants, pour les vérifications de clôture (SPEC 013.3). Implémentée par le module membres :
 * {@code cashbook} ne dépend pas de lui (pas de cycle entre modules).
 */
public interface DueReceiptChecks {

    /** Parmi ces recettes de cotisation, nombre de celles qui n'ont pas de reçu établi. */
    int withoutReceipt(Collection<UUID> transactionIds);
}
