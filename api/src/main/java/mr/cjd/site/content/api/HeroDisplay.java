package mr.cjd.site.content.api;

import mr.cjd.site.media.api.PublicImage;

/**
 * Accroche à afficher sur le site, dans la langue demandée. Un texte vide est {@code null} : le site affiche alors un
 * repère, jamais le texte de l'autre langue (constitution V, FR-012). {@code photo} est {@code null} tant qu'aucune
 * photo n'est publiée.
 *
 * @param apercu vrai uniquement pour la version de travail servie avec un jeton d'aperçu valide
 */
public record HeroDisplay(
        String title,
        String highlightedWord,
        String intro,
        String button1,
        String button2,
        PublicImage photo,
        boolean preview) {}
