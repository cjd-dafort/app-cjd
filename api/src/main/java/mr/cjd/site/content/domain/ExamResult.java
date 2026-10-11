package mr.cjd.site.content.domain;

import mr.cjd.site.common.BilingualText;

/**
 * Résultat d'examen du constat : « 11 admis sur 34 », avec son libellé bilingue. {@code toConfirm} signale un nombre
 * d'admis pas encore officiel : le site l'affiche entre crochets (principe V). Un nombre non saisi est {@code null} ;
 * un indicateur absent vaut {@code false} (objet plutôt que primitif : un {@code null} reçu n'est pas une erreur).
 */
public record ExamResult(Integer admitted, Integer total, BilingualText label, Boolean toConfirm) {

    public ExamResult {
        label = label == null ? BilingualText.EMPTY : label;
        toConfirm = Boolean.TRUE.equals(toConfirm);
    }
}
