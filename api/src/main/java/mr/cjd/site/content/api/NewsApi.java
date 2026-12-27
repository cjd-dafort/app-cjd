package mr.cjd.site.content.api;

import java.util.List;
import java.util.Optional;
import mr.cjd.site.common.Language;

/** Ce que le site et les autres modules lisent des actualités (SPEC 010). */
public interface NewsApi {

    /**
     * Les {@code limit} dernières actualités en ligne dans la langue demandée. En arabe, seules celles dont le titre,
     * le résumé et le texte arabes existent (FR-006) ; aucune ne se replie sur le français.
     */
    List<NewsDisplay.Card> latest(Language language, int limit);

    /** La page d'une actualité en ligne, ou vide (inconnue, non publiée, dépubliée, arabe incomplet en arabe). */
    Optional<NewsDisplay.Page> page(String slug, Language language);

    /** Titres français des actualités en ligne sans version arabe complète, pour le tableau de bord (SPEC 011). */
    List<String> missingArabic();

    /** Une actualité, publiée ou non, par son titre français (recherche du tableau de bord, SPEC 030). */
    record NewsTitle(java.util.UUID id, String title) {}

    /** Toutes les actualités, les plus récentes d'abord. */
    List<NewsTitle> titles();

    /** Chemins publics des pages d'actualité en ligne, par langue ({@code /fr/actualites/<slug>}), pour le plan du site. */
    List<String> publicPaths();
}
