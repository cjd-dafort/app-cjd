package mr.cjd.site.parametres.domaine;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import org.springframework.stereotype.Component;

/** Date au format {@code AAAA-MM-JJ}, pas dans le futur (R-08). */
@Component
class NormaliseurDate implements NormaliseurValeur {

    static final String ERREUR = "Date invalide";
    private final Clock horloge;

    NormaliseurDate(Clock horloge) {
        this.horloge = horloge;
    }

    @Override
    public TypeParametre type() {
        return TypeParametre.DATE;
    }

    @Override
    public Resultat normaliser(CleParametre cle, String brut) {
        try {
            var date = LocalDate.parse(brut.strip());
            if (date.isAfter(LocalDate.now(horloge)) || date.getYear() < 1900) {
                return Resultat.refuse(ERREUR);
            }
            return Resultat.valide(date.toString());
        } catch (DateTimeParseException e) {
            return Resultat.refuse(ERREUR);
        }
    }
}
