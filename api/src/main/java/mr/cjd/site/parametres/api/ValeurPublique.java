package mr.cjd.site.parametres.api;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Un paramètre tel que le voit le site : soit une {@code valeur} (avec sa forme {@code affichage} pour un
 * téléphone), soit un {@code repere} provisoire quand l'information manque.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ValeurPublique(String valeur, String affichage, String repere) {

    public static ValeurPublique avecValeur(String valeur, String affichage) {
        return new ValeurPublique(valeur, affichage, null);
    }

    public static ValeurPublique repere(String repere) {
        return new ValeurPublique(null, null, repere);
    }
}
