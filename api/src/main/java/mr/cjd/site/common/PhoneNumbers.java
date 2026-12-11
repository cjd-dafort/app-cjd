package mr.cjd.site.common;

/**
 * Normalisation des numéros de téléphone (R-08), partagée par les paramètres du site (SPEC 002) et le registre des
 * membres (SPEC 014). Numéro mauritanien : 8 chiffres commençant par 2, 3 ou 4 ; espaces, tirets, points et indicatif
 * {@code +222} acceptés. Numéro étranger (registre seulement) : {@code +} suivi de 6 à 15 chiffres, conservé ainsi.
 */
public final class PhoneNumbers {

    public static final String LENGTH_ERROR = "Le numéro doit contenir 8 chiffres";
    public static final String START_ERROR = "Le numéro doit commencer par 2, 3 ou 4";
    public static final String FOREIGN_ERROR =
            "Numéro étranger : saisissez l'indicatif avec « + » suivi de 6 à 15 chiffres";

    /** Valeur normalisée, ou message d'erreur. */
    public record Result(String value, String error) {

        public boolean isError() {
            return error != null;
        }
    }

    private PhoneNumbers() {}

    /** Numéro mauritanien uniquement : renvoie les 8 chiffres. */
    public static Result local(String raw) {
        var text = raw == null ? "" : raw.strip();
        // Seuls les séparateurs usuels sont tolérés ; une lettre ou un autre symbole est une faute de frappe.
        if (!text.matches("\\+?[0-9 .\\-\\u00A0]+")) {
            return new Result(null, LENGTH_ERROR);
        }
        var digits = text.replaceAll("[^0-9]", "");
        if (digits.startsWith("222") && digits.length() == 11) {
            digits = digits.substring(3);
        }
        if (digits.length() != 8) {
            return new Result(null, LENGTH_ERROR);
        }
        if ("234".indexOf(digits.charAt(0)) < 0) {
            return new Result(null, START_ERROR);
        }
        return new Result(digits, null);
    }

    /** Numéro mauritanien (8 chiffres) ou étranger ({@code +} et 6 à 15 chiffres, sans séparateurs). */
    public static Result anyCountry(String raw) {
        var text = raw == null ? "" : raw.strip();
        var digits = text.replaceAll("[^0-9]", "");
        if (text.startsWith("+") && !digits.startsWith("222")) {
            if (!text.matches("\\+[0-9 .\\-\\u00A0]+") || digits.length() < 6 || digits.length() > 15) {
                return new Result(null, FOREIGN_ERROR);
            }
            return new Result("+" + digits, null);
        }
        return local(text);
    }

    /** {@code 22334455} devient {@code 22 33 44 55} ; toute autre valeur est rendue telle quelle. */
    public static String group(String eightDigits) {
        if (eightDigits == null || !eightDigits.matches("[0-9]{8}")) {
            return eightDigits;
        }
        return eightDigits.replaceAll("(\\d{2})(?=\\d)", "$1 ");
    }
}
