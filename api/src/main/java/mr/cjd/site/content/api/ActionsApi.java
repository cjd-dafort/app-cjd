package mr.cjd.site.content.api;

import mr.cjd.site.common.Language;

/** Ce que le site lit des actions (SPEC 006). */
public interface ActionsApi {

    /**
     * Les actions en ligne, groupées par année scolaire (la plus récente d'abord), dans la langue demandée. Avec un jeton
     * d'aperçu valide pour une action, celle-ci est montrée dans sa version de travail ; un jeton invalide, expiré ou
     * d'une autre finalité est ignoré, jamais une erreur.
     */
    ActionsDisplay display(Language language, String tokenPreview);
}
