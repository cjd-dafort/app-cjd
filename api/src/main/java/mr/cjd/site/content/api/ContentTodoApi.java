package mr.cjd.site.content.api;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.media.api.PublicImage;

/**
 * Ce que les contenus éditoriaux ont « à faire » pour le tableau de bord (SPEC 011, FR-001) : calculé à la lecture,
 * jamais stocké. Le filtrage par rôle est l'affaire de l'appelant.
 */
public interface ContentTodoApi {

    /** Sorte de contenu, pour mener à l'écran où l'élément se traite (research R-03 de la SPEC 011). */
    enum Kind {
        ACTION,
        NEWS,
        ABOUT,
        HERO,
        FINDINGS
    }

    /** Un contenu concerné ; {@code id} est nul pour les contenus uniques (accroche, constat, qui sommes-nous). */
    record PendingContent(Kind kind, UUID id, String title) {}

    /** Action de l'année scolaire en cours, pour le tableau du bureau (FR-002). */
    record ActionSummary(
            UUID id,
            String title,
            String place,
            LocalDate date,
            PublicationStatus status,
            boolean arabicComplete,
            Instant updatedAt,
            PublicImage photo) {}

    /** Contenus en ligne dont la traduction arabe est incomplète : actions, actualités, « Qui sommes-nous ». */
    List<PendingContent> missingArabic();

    /**
     * Brouillons et modifications non publiées : actions et actualités jamais publiées (hors actualités programmées)
     * ou modifiées sans publication ; accroche et constat modifiés sans publication.
     */
    List<PendingContent> drafts();

    /** « 2025-2026 » : l'année scolaire en cours. */
    String currentSchoolYear();

    /** Actions rangées dans l'année scolaire en cours, la plus récemment modifiée d'abord. */
    List<ActionSummary> currentYearActions(int limit);
}
