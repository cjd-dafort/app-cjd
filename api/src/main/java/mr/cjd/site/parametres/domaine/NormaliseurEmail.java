package mr.cjd.site.parametres.domaine;

import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/** Adresse e-mail : minuscules, 254 caractères au plus, forme {@code local@domaine.tld} (R-08). */
@Component
class NormaliseurEmail implements NormaliseurValeur {

    static final String ERREUR = "Adresse e-mail invalide";
    private static final Pattern FORME = Pattern.compile(
            "^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$");

    @Override
    public TypeParametre type() {
        return TypeParametre.EMAIL;
    }

    @Override
    public Resultat normaliser(CleParametre cle, String brut) {
        var texte = brut.strip().toLowerCase(Locale.ROOT);
        var local = texte.indexOf('@');
        if (texte.length() > 254
                || !FORME.matcher(texte).matches()
                || texte.contains("..")
                || (local > 64)
                || texte.startsWith(".")
                || texte.substring(0, Math.max(local, 0)).endsWith(".")) {
            return Resultat.refuse(ERREUR);
        }
        return Resultat.valide(texte);
    }
}
