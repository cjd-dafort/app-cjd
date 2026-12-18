package mr.cjd.site.settings.api;

import java.util.Optional;
import mr.cjd.site.common.Language;

/** Ce que les autres modules (messages, tableau de bord, site) peuvent lire des paramètres. */
public interface SettingsApi {

    /** Adresse qui reçoit la copie des messages du formulaire, ou vide si elle n'est pas renseignée (FR-011). */
    Optional<String> messagesRecipient();

    /**
     * Numéro de don Bankily ou Masrvi des paramètres (SPEC 013, rappel sur le compte de caisse correspondant), vide s'il
     * n'est pas renseigné ou si le type de compte n'a pas de numéro.
     */
    Optional<String> donationNumber(String accountType);

    /** Nombre de champs obligatoires vides ou encore au repère (FR-005). */
    int fieldsToComplete();

    /** Libellés des champs à compléter, dans l'ordre du catalogue (tableau de bord, SPEC 011). */
    java.util.List<String> labelsToComplete();

    PublicSettings publicItem(Language language);

    /** Logo du club en PNG (SPEC 021 : impression de la carte de membre), vide s'il n'est pas défini. */
    Optional<byte[]> logoPng();

    /**
     * SPEC 025 : pose le logo de démonstration (même traitement qu'un envoi du backoffice), seulement si aucun logo
     * n'est défini. Réservée au module demo : refusée si {@code cjd.demo.mode} est faux. Doit être appelée dans une transaction ; annulée, elle ne laisse aucun fichier.
     */
    void importDemoLogo(byte[] content, java.util.UUID author);
}
