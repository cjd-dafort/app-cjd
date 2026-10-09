package mr.cjd.site.contenus.api;

import mr.cjd.site.medias.api.ImagePublique;

/**
 * Accroche à afficher sur le site, dans la langue demandée. Un texte vide est {@code null} : le site affiche alors un
 * repère, jamais le texte de l'autre langue (constitution V, FR-012). {@code photo} est {@code null} tant qu'aucune
 * photo n'est publiée.
 *
 * @param apercu vrai uniquement pour la version de travail servie avec un jeton d'aperçu valide
 */
public record AffichageAccroche(
        String titre,
        String motValeur,
        String intro,
        String bouton1,
        String bouton2,
        ImagePublique photo,
        boolean apercu) {}
