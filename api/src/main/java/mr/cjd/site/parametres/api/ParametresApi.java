package mr.cjd.site.parametres.api;

import java.util.Optional;
import mr.cjd.site.commun.Langue;

/** Ce que les autres modules (messages, tableau de bord, site) peuvent lire des paramètres. */
public interface ParametresApi {

    /** Adresse qui reçoit la copie des messages du formulaire, ou vide si elle n'est pas renseignée (FR-011). */
    Optional<String> destinataireMessages();

    /** Nombre de champs obligatoires vides ou encore au repère (FR-005). */
    int champsACompleter();

    ParametresPublics publics(Langue langue);
}
