package mr.cjd.site.cashbook.api;

import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

/**
 * Reprise des opérations tenues hors de l'application (SPEC 038) : elles sont déjà réglées, donc validées, sans
 * justificatif et sans ligne au journal d'activité (l'appelant en écrit une seule). Une transaction est obligatoire.
 */
public interface CashIntake {

    /** Opération à reprendre ; {@code payee} est le donateur d'une recette ou le bénéficiaire d'une dépense. */
    record Entry(LocalDate date, long amount, String label, String payee, boolean anonymousDonor) {}

    /** Noms français des catégories de dépense proposées à la saisie. */
    Set<String> expenseCategories();

    /** Ouvre le compte Masrvi, à zéro. */
    UUID openMasrviAccount(UUID author);

    void membershipFee(UUID accountId, Entry entry, UUID author);

    void donation(UUID accountId, Entry entry, UUID author);

    void otherIncome(UUID accountId, Entry entry, UUID author);

    void expense(UUID accountId, String category, Entry entry, UUID author);

    /**
     * Recette de cotisation à la date provisoire, à confirmer (FR-022). {@code dateGroup} lie les parts d'un même versement ;
     * nul s'il n'en a qu'une.
     */
    UUID due(UUID accountId, LocalDate provisionalDate, long amount, String label, UUID dateGroup, UUID author);

    /** Solde calculé du compte, pour vérifier la reprise avant de l'enregistrer. */
    long balance(UUID accountId);
}
