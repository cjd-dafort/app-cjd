package mr.cjd.site.common;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Événement publié par chaque module pour le journal d'activité (spec technique §7.3, R-07).
 * Le libellé, le détail et les changements ne contiennent jamais d'adresse e-mail, de jeton ni de mot de passe, ni le
 * nom d'un membre (SPEC 011.1, FR-005 et FR-006).
 *
 * @param label phrase complète, lue par le fil de l'accueil
 * @param detail objet concerné, sans l'action (« CJD-0009 ») ; nul : le journal affiche le libellé
 * @param changes champs réellement modifiés ; vide si l'activité n'est pas une modification
 */
public record ActivityPerformed(
        UUID actor,
        String action,
        String typeContent,
        String contentId,
        String label,
        Instant when,
        String detail,
        List<ActivityChange> changes) {

    public ActivityPerformed {
        changes = changes == null ? List.of() : List.copyOf(changes);
    }

    public ActivityPerformed(
            UUID actor, String action, String typeContent, String contentId, String label, Instant when) {
        this(actor, action, typeContent, contentId, label, when, null, List.of());
    }

    public ActivityPerformed withDetail(String newDetail) {
        return new ActivityPerformed(actor, action, typeContent, contentId, label, when, newDetail, changes);
    }

    public ActivityPerformed withChanges(List<ActivityChange> newChanges) {
        return new ActivityPerformed(actor, action, typeContent, contentId, label, when, detail, newChanges);
    }
}
