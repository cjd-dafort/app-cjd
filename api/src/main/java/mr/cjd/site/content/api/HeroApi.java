package mr.cjd.site.content.api;

import mr.cjd.site.common.Language;

/** Ce que le site public lit de l'accroche (SPEC 004 ; la page d'accueil complète arrive avec la SPEC 008). */
public interface HeroApi {

    /**
     * L'accroche dans la langue demandée. Sans jeton d'aperçu valide, c'est la version <b>publiée</b> (tous les champs
     * {@code null} tant que rien n'est publié) ; avec un jeton valide, la version de travail. Un jeton invalide,
     * expiré ou absent n'est jamais une erreur : il est ignoré.
     */
    HeroDisplay display(Language language, String tokenPreview);
}
