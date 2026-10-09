package mr.cjd.site.parametres.domaine;

/** Valide et normalise la saisie d'un paramètre d'un type donné (R-08). */
public interface NormaliseurValeur {

    TypeParametre type();

    /**
     * @param cle paramètre visé (certaines règles dépendent de la clé : longueur, domaine attendu)
     * @param brut saisie telle que reçue, jamais {@code null} ni vide
     */
    Resultat normaliser(CleParametre cle, String brut);

    /** Valeur normalisée, ou message d'erreur (bloquant), plus un avertissement éventuel (non bloquant). */
    record Resultat(String valeur, String erreur, String avertissement) {

        public static Resultat valide(String valeur) {
            return new Resultat(valeur, null, null);
        }

        public static Resultat valideAvecAvertissement(String valeur, String avertissement) {
            return new Resultat(valeur, null, avertissement);
        }

        public static Resultat refuse(String erreur) {
            return new Resultat(null, erreur, null);
        }

        public boolean estErreur() {
            return erreur != null;
        }
    }
}
