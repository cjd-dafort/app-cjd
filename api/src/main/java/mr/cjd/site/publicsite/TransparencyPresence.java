package mr.cjd.site.publicsite;

import java.util.List;

/**
 * Pages « Transparence » publiées (SPEC 008, FR-013). Tant que la SPEC 015 n'est pas livrée, aucune : la section est
 * absente du plan du site. La SPEC 015 fournit sa propre implémentation, qui remplace celle par défaut.
 */
public interface TransparencyPresence {

    /** Chemins publics des pages de transparence à lister dans le plan du site (ex. {@code /fr/transparence}) ; vide sans bilan publié. */
    List<String> pages();
}
