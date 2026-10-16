package mr.cjd.site.settings.api;

import java.util.Optional;
import mr.cjd.site.common.Language;

/** Ce que les autres modules (messages, tableau de bord, site) peuvent lire des paramètres. */
public interface SettingsApi {

    /** Adresse qui reçoit la copie des messages du formulaire, ou vide si elle n'est pas renseignée (FR-011). */
    Optional<String> messagesRecipient();

    /** Nombre de champs obligatoires vides ou encore au repère (FR-005). */
    int fieldsToComplete();

    PublicSettings publicItem(Language language);
}
