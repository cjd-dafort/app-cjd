package mr.cjd.site.content.api;

import mr.cjd.site.common.Language;

/** Ce que les autres modules et le site lisent du constat et des résultats (SPEC 005). */
public interface FindingsApi {

    /**
     * Le constat dans la langue demandée. Sans jeton d'aperçu valide de finalité « findings », c'est la version
     * <b>publiée</b> (textes {@code null} et listes vides tant que rien n'est publié) ; avec un tel jeton, la version de
     * travail. Un jeton invalide, expiré ou d'une autre finalité est ignoré, jamais une erreur.
     */
    FindingsDisplay display(Language language, String tokenPreview);

    /** Nombre de résultats « à confirmer » de la version publiée, pour le tableau de bord (SPEC 011, FR-009). */
    int toConfirmCount();
}
