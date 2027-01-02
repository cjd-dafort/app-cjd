package mr.cjd.site.cashbook.api;

import java.time.LocalDate;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;

/**
 * Recettes de cotisation (SPEC 014, FR-004) : le module membres crée et annule ici, dans sa propre transaction, la
 * recette de catégorie « Cotisation » liée à chaque paiement. Aucune autre voie ne crée cette catégorie.
 */
public interface DueIncomes {

    /** Crée une recette validée de catégorie « Cotisation » ; renvoie l'identifiant de l'opération. */
    UUID record(UUID accountId, LocalDate date, long amount, String label, UUID author);

    /** Annule la recette par contre-passation (réservé à l'administrateur, contrôlé par l'appelant). */
    void cancel(UUID transactionId, String reason, UUID author);

    /** Nom du compte de trésorerie qui a reçu l'opération (reçu remis au membre, SPEC 022). */
    String accountName(UUID transactionId);

    /** Parmi les opérations données, celles qui sont annulées. */
    Set<UUID> cancelled(Collection<UUID> transactionIds);

    /** Recettes reprises dont la date est encore provisoire (SPEC 038, FR-022). */
    Set<UUID> awaitingDate(Collection<UUID> transactionIds);
}
