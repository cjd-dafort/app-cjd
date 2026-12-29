package mr.cjd.site.content.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.content.domain.ActionService.RevisionRole;
import mr.cjd.site.content.domain.RevisionChanges;
import mr.cjd.site.content.domain.RevisionKind;

/**
 * Une version dans l'historique d'une action (contrat : contracts/action-revisions-api.yaml). {@code createdBy} est le
 * nom affiché de l'auteur, {@code null} si aucun auteur n'est enregistré.
 */
public record RevisionView(
        UUID id,
        RevisionKind kind,
        RevisionRole role,
        boolean restorable,
        boolean firstPublication,
        boolean initial,
        Instant restoredFromDate,
        Instant createdAt,
        String createdBy,
        List<RevisionChanges.Change> changes,
        Summary content) {

    /** Ce que contient la version, pour son détail sur ordinateur (SPEC 032, vue 006.2). */
    public record Summary(String title, String titleAr, boolean hasPhoto, int results) {}
}
