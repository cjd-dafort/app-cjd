package mr.cjd.site.content.domain;

import mr.cjd.site.common.BilingualText;

/**
 * Chiffre de départ du constat, affiché en très grand sur le site (« 0 % », « 14 % »). La valeur est un texte court
 * libre (spec, cas limites) ; son libellé est bilingue. Une valeur absente est {@code null}.
 */
public record KeyFigure(String value, BilingualText label) {

    public KeyFigure {
        label = label == null ? BilingualText.EMPTY : label;
    }
}
