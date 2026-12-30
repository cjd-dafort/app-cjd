package mr.cjd.site.messages.domain;

import mr.cjd.site.common.Language;

/**
 * Ce que la liste demande (SPEC 034) : onglet, recherche, profil, langue et ordre. {@code term} est le texte saisi ;
 * une valeur {@code null} ne filtre pas.
 */
public record MessageSearch(
        MessageFilter status, String term, Profile profile, Language language, Sort sort, boolean ascending) {

    public enum Sort {
        RECEIVED,
        NAME,
        PROFILE,
        STATUS
    }
}
