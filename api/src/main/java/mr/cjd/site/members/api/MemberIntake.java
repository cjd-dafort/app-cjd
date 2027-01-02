package mr.cjd.site.members.api;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Reprise du registre et des cotisations tenus hors de l'application (SPEC 038), sans ligne au journal d'activité
 * (l'appelant en écrit une seule). Une transaction est obligatoire.
 */
public interface MemberIntake {

    /** Membre à reprendre ; {@code phone} est déjà normalisé, nul s'il reste à confirmer. */
    record NewMember(int number, String name, String phone, LocalDate joinedOn) {}

    /** Versements d'un membre, du plus ancien au plus récent. */
    record Installments(UUID memberId, LocalDate joinedOn, List<Long> amounts) {}

    /** Crée le membre, « Membre actif », sous son numéro d'origine. */
    UUID register(NewMember member, UUID author);

    /** Fait repartir les numéros de membre après le plus grand numéro repris. */
    void continueNumbers();

    /**
     * Répartit les versements en mois consécutifs depuis le mois d'adhésion (FR-008), fixe le barème des exercices
     * couverts et crée une recette par versement et par exercice, à dater plus tard. Renvoie le nombre de recettes.
     */
    int recordInstallments(
            List<Installments> installments,
            long monthlyAmount,
            UUID accountId,
            LocalDate provisionalDate,
            UUID author);
}
