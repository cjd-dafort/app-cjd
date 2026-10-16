package mr.cjd.site.common;

import java.time.Instant;
import java.util.UUID;

/**
 * Événement publié par chaque module pour le journal d'activité (spec technique §7.3, R-07).
 * Le libellé ne contient jamais d'adresse e-mail, de jeton ni de mot de passe.
 */
public record ActivityPerformed(
        UUID actor, String action, String typeContent, String contentId, String label, Instant when) {}
