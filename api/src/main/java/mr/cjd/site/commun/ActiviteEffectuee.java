package mr.cjd.site.commun;

import java.time.Instant;
import java.util.UUID;

/**
 * Événement publié par chaque module pour le journal d'activité (spec technique §7.3, R-07).
 * Le libellé ne contient jamais d'adresse e-mail, de jeton ni de mot de passe.
 */
public record ActiviteEffectuee(
        UUID acteur, String action, String typeContenu, String contenuId, String libelle, Instant quand) {}
