package mr.cjd.site.members.api;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Lecture d'un membre par les autres modules (SPEC 021 : cartes). Aucune donnée de contact ni montant individuel n'en
 * sort, sauf le numéro WhatsApp et le reste dû inclus dans la raison d'un refus, destinés au trésorier.
 */
public interface MemberDirectory {

    /**
     * Membre tel qu'une carte l'imprime : nom, catégorie ({@code MemberCategory}, nulle si non renseignée), numéro
     * permanent (nul avant la première carte), présence d'une photo.
     */
    record MemberSummary(
            UUID id,
            String name,
            boolean active,
            String category,
            String categoryLabel,
            Integer memberNumber,
            boolean hasPhoto) {}

    /**
     * Droit à une carte pour l'exercice en cours (SPEC 021, FR-002) : {@code dueStatus} est la valeur de
     * {@code DueStatus} ; {@code reason} explique le refus en français, nulle si le membre est éligible ; {@code dueSummary}
     * résume ce qui est dû (« En retard · doit sept. et oct. »), nul hors retard ou paiement partiel (SPEC 021.1).
     */
    record Eligibility(
            int fiscalYear, String dueStatus, boolean eligible, String reason, String dueSummary, String paidThrough) {}

    Optional<MemberSummary> find(UUID id);

    /** Toutes les fiches non anonymisées, dans l'ordre des noms (recherche du tableau de bord, SPEC 030). */
    List<MemberSummary> identified();

    /**
     * Fiche à relier depuis un autre module (SPEC 007.1) : vide si elle n'existe pas ou si elle est anonymisée. Prend le
     * verrou partagé de la fiche, pour attendre une anonymisation en cours ; à appeler dans une transaction.
     */
    Optional<MemberSummary> lockIdentified(UUID id);

    /** @throws mr.cjd.site.common.ApiError 404 si le membre n'existe pas */
    Eligibility eligibility(UUID id);

    /**
     * Numéro permanent du membre, attribué à la première demande et jamais réutilisé (FR-001). Doit être appelé dans
     * une transaction.
     */
    int assignMemberNumber(UUID id);

    /**
     * Numéro WhatsApp du membre pour l'envoi de sa carte (SPEC 021, FR-015) : indicatif sans {@code +} ni séparateur
     * ({@code 22236000000}) ; vide sans numéro. Seul le trésorier le reçoit, jamais la page publique.
     */
    Optional<String> whatsappNumber(UUID id);

    /** Photo du membre en JPEG, vide s'il n'en a pas. */
    Optional<byte[]> photo(UUID id);

    /** Statut de cotisation de l'exercice en cours par membre actif (valeur de {@code DueStatus}). */
    Map<UUID, String> currentDueStatuses();

    /** Exercice en cours, désigné par son année de début. */
    int currentFiscalYear();
}
