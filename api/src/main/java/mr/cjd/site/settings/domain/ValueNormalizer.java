package mr.cjd.site.settings.domain;

/** Valide et normalise la saisie d'un paramètre d'un type donné (R-08). */
public interface ValueNormalizer {

    SettingType type();

    /**
     * @param cle paramètre visé (certaines règles dépendent de la clé : longueur, domaine attendu)
     * @param brut saisie telle que reçue, jamais {@code null} ni vide
     */
    Result normalize(SettingKey key, String raw);

    /** Valeur normalisée, ou message d'erreur (bloquant), plus un avertissement éventuel (non bloquant). */
    record Result(String value, String error, String warning) {

        public static Result valid(String value) {
            return new Result(value, null, null);
        }

        public static Result validWithWarning(String value, String warning) {
            return new Result(value, null, warning);
        }

        public static Result refused(String error) {
            return new Result(null, error, null);
        }

        public boolean isError() {
            return error != null;
        }
    }
}
