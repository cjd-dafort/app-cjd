package mr.cjd.site.dashboard.domain;

import java.time.Instant;
import java.util.List;
import mr.cjd.site.common.ActivityChange;

/**
 * Une ligne du journal d'activité (SPEC 011.1, FR-003). {@code detail} vaut le libellé d'origine pour une activité
 * antérieure à cette spec (FR-008) ; {@code label} reste renvoyé pour la version précédente du backoffice.
 */
public record AuditLogEntry(
        long id,
        String actorName,
        String label,
        String contentType,
        String actionLabel,
        String detail,
        List<ActivityChange> changes,
        ActivityDomain domain,
        String domainLabel,
        Instant at) {}
