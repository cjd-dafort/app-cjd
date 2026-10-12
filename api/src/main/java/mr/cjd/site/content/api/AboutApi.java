package mr.cjd.site.content.api;

import mr.cjd.site.common.Language;

/** Ce que le site public lit du bloc « Qui sommes-nous » (SPEC 008). Jamais de repli d'une langue sur l'autre. */
public interface AboutApi {

    /** Le bloc dans la langue demandée ; un texte vide dans cette langue vaut {@code null}. */
    AboutDisplay display(Language language);
}
