package mr.cjd.site.parametres.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class NormaliseurDateTests {

    private final NormaliseurDate normaliseur =
            new NormaliseurDate(Clock.fixed(Instant.parse("2026-10-09T12:00:00Z"), ZoneId.of("Africa/Nouakchott")));

    private NormaliseurValeur.Resultat normaliser(String brut) {
        return normaliseur.normaliser(CleParametre.DATE_CREATION, brut);
    }

    @Test
    void accepteUneDatePasseeOuDuJour() {
        assertThat(normaliser("2025-03-14").valeur()).isEqualTo("2025-03-14");
        assertThat(normaliser(" 2026-10-09 ").valeur()).isEqualTo("2026-10-09");
    }

    @Test
    void refuseUneDateInvalideOuFuture() {
        for (var saisie :
                new String[] {"14/03/2025", "2025-13-01", "2025-02-30", "demain", "2026-10-10", "1850-01-01"}) {
            assertThat(normaliser(saisie).erreur()).as(saisie).isEqualTo("Date invalide");
        }
    }
}
