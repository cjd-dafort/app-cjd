package mr.cjd.site.parametres.domaine;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/** Choisit le normaliseur selon le type du paramètre. Une saisie vide donne « vide » sans erreur. */
@Component
public class Normaliseurs {

    private final Map<TypeParametre, NormaliseurValeur> parType = new EnumMap<>(TypeParametre.class);

    Normaliseurs(List<NormaliseurValeur> normaliseurs) {
        normaliseurs.forEach(n -> parType.put(n.type(), n));
    }

    NormaliseurValeur.Resultat normaliser(CleParametre cle, String brut) {
        // Le logo a sa propre route : même vide, il ne passe jamais par l'enregistrement par lot.
        if (cle.type() == TypeParametre.IMAGE) {
            return NormaliseurValeur.Resultat.refuse("Le logo se téléverse depuis son propre bouton.");
        }
        if (brut == null || brut.isBlank()) {
            return NormaliseurValeur.Resultat.valide(null);
        }
        var normaliseur = parType.get(cle.type());
        if (normaliseur == null) {
            return NormaliseurValeur.Resultat.refuse("Ce type de champ n'est pas encore pris en charge.");
        }
        return normaliseur.normaliser(cle, brut);
    }
}
