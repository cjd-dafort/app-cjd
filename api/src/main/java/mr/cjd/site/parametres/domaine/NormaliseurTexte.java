package mr.cjd.site.parametres.domaine;

import org.springframework.stereotype.Component;

/** Texte libre : espaces de bord retirés, longueur limitée (200 caractères, 300 pour le siège). */
@Component
class NormaliseurTexte implements NormaliseurValeur {

    @Override
    public TypeParametre type() {
        return TypeParametre.TEXTE;
    }

    @Override
    public Resultat normaliser(CleParametre cle, String brut) {
        var texte = brut.strip();
        if (texte.chars().anyMatch(Character::isISOControl)) {
            return Resultat.refuse("Le texte contient des caractères non autorisés");
        }
        var maximum = longueurMaximale(cle);
        if (texte.length() > maximum) {
            return Resultat.refuse("Texte trop long (" + maximum + " caractères maximum)");
        }
        return Resultat.valide(texte);
    }

    static int longueurMaximale(CleParametre cle) {
        return cle == CleParametre.SIEGE_FR || cle == CleParametre.SIEGE_AR ? 300 : 200;
    }
}
