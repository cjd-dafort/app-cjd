package mr.cjd.site.common;

import jakarta.persistence.Embeddable;

/**
 * Texte en deux langues (constitution, principe I) : colonnes {@code xxx_fr} / {@code xxx_ar} côté base (les noms sont
 * donnés par l'entité qui l'embarque), objet {@code {"fr": …, "ar": …}} dans un brouillon {@code jsonb}. Une valeur
 * absente est {@code null}, jamais un texte de remplacement : l'autre langue n'est jamais proposée à sa place.
 */
@Embeddable
public record BilingualText(String fr, String ar) {

    public static final BilingualText EMPTY = new BilingualText(null, null);

    /** Vrai si aucune des deux langues n'est renseignée. */
    public boolean empty() {
        return fr == null && ar == null;
    }

    /** Le texte de la langue demandée, {@code null} s'il est vide (pas de repli sur l'autre langue). */
    public String forLocale(Language language) {
        return language == Language.AR ? ar : fr;
    }
}
