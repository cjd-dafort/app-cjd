package mr.cjd.site.medias.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ClesStockageTests {

    private final ClesStockage cles = new ClesStockage(Clock.system(ZoneId.of("Africa/Nouakchott")));
    private final UUID id = UUID.fromString("01999999-aaaa-7bbb-8ccc-0123456789ab");

    @Test
    void lesClesRespectentLesFormatsDeLaRecherche() {
        var envoi = Instant.parse("2026-10-09T10:00:00Z");
        assertThat(cles.version(id, envoi, 1, 960, "webp")).isEqualTo("2026/10/" + id + "-r1-960.webp");
        assertThat(cles.version(id, envoi, 3, 480, "jpg")).isEqualTo("2026/10/" + id + "-r3-480.jpg");
        assertThat(cles.svg(id, envoi)).isEqualTo("2026/10/" + id + "-r1.svg");
        assertThat(cles.original(id, envoi, "jpg")).isEqualTo("prive/2026/10/" + id + ".jpg");
    }

    @Test
    void uneRevisionDifferenteDonneUnAutreNom() {
        var envoi = Instant.parse("2026-10-09T10:00:00Z");
        assertThat(cles.version(id, envoi, 1, 960, "webp")).isNotEqualTo(cles.version(id, envoi, 2, 960, "webp"));
    }

    @Test
    void leDossierSuitLeMoisDEnvoiAuFuseauDuClub() {
        // Nouakchott = UTC+0 : le 31 octobre à 23 h 59 reste en octobre, le 1er novembre à 00 h 00 passe en novembre.
        assertThat(cles.original(id, Instant.parse("2026-10-31T23:59:59Z"), "png"))
                .contains("/2026/10/");
        assertThat(cles.original(id, Instant.parse("2026-11-01T00:00:00Z"), "png"))
                .contains("/2026/11/");
    }

    @Test
    void uneCleDeVersionNeCommenceJamaisParLeDossierPrive() {
        var envoi = Instant.parse("2026-10-09T10:00:00Z");
        assertThat(cles.version(id, envoi, 1, 480, "webp")).doesNotStartWith(ClesStockage.PREFIXE_PRIVE);
        assertThat(cles.svg(id, envoi)).doesNotStartWith(ClesStockage.PREFIXE_PRIVE);
    }
}
