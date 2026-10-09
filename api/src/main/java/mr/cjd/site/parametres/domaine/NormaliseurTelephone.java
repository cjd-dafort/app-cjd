package mr.cjd.site.parametres.domaine;

import org.springframework.stereotype.Component;

/**
 * Numéro mauritanien : 8 chiffres commençant par 2, 3 ou 4. Accepte espaces, tirets, points et l'indicatif
 * {@code +222} ; ne conserve que les 8 chiffres (R-08).
 */
@Component
public class NormaliseurTelephone implements NormaliseurValeur {

    static final String ERREUR_LONGUEUR = "Le numéro doit contenir 8 chiffres";
    static final String ERREUR_DEBUT = "Le numéro doit commencer par 2, 3 ou 4";

    @Override
    public TypeParametre type() {
        return TypeParametre.TELEPHONE;
    }

    @Override
    public Resultat normaliser(CleParametre cle, String brut) {
        var texte = brut.strip();
        // Seuls les séparateurs usuels sont tolérés ; une lettre ou un autre symbole est une faute de frappe.
        if (!texte.matches("\\+?[0-9 .\\-\\u00A0]+")) {
            return Resultat.refuse(ERREUR_LONGUEUR);
        }
        var chiffres = texte.replaceAll("[^0-9]", "");
        if (texte.startsWith("+") && chiffres.startsWith("222") && chiffres.length() == 11) {
            chiffres = chiffres.substring(3);
        } else if (!texte.startsWith("+") && chiffres.startsWith("222") && chiffres.length() == 11) {
            chiffres = chiffres.substring(3);
        }
        if (chiffres.length() != 8) {
            return Resultat.refuse(ERREUR_LONGUEUR);
        }
        if ("234".indexOf(chiffres.charAt(0)) < 0) {
            return Resultat.refuse(ERREUR_DEBUT);
        }
        return Resultat.valide(chiffres);
    }

    /** {@code 22334455} devient {@code 22 33 44 55} ; toute autre valeur est rendue telle quelle. */
    public static String grouper(String huitChiffres) {
        if (huitChiffres == null || !huitChiffres.matches("[0-9]{8}")) {
            return huitChiffres;
        }
        return huitChiffres.replaceAll("(\\d{2})(?=\\d)", "$1 ");
    }
}
