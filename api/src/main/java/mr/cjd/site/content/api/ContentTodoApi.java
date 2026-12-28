package mr.cjd.site.content.api;

import java.util.List;
import java.util.UUID;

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

    /** Actions du site : en ligne, et brouillons jamais publiés (SPEC 030). */
    record ActionCounts(int published, int drafts) {}

    /** Contenus en ligne dont la traduction arabe est incomplète : actions, actualités, « Qui sommes-nous ». */
    List<PendingContent> missingArabic();

    /**
     * Brouillons et modifications non publiées : actions et actualités jamais publiées (hors actualités programmées)
     * ou modifiées sans publication ; accroche et constat modifiés sans publication.
     */
    List<PendingContent> drafts();

    ActionCounts actionCounts();
}
