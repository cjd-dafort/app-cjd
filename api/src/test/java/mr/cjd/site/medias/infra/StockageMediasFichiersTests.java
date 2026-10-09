package mr.cjd.site.medias.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import mr.cjd.site.medias.api.StockageMedias;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class StockageMediasFichiersTests {

    @TempDir
    Path racine;

    private StockageMedias stockage() {
        return new StockageMediasFichiers(racine.toString(), "/media/");
    }

    @Test
    void enregistrerPuisLirePuisSupprimer() throws Exception {
        var stockage = stockage();
        var url = stockage.enregistrer(
                "logo/a.png", new ByteArrayInputStream("abc".getBytes(StandardCharsets.UTF_8)), "image/png");

        assertThat(url.toString()).isEqualTo("/media/logo/a.png");
        assertThat(new String(stockage.lire("logo/a.png").readAllBytes(), StandardCharsets.UTF_8))
                .isEqualTo("abc");
        assertThat(Files.exists(racine.resolve("logo/a.png"))).isTrue();

        stockage.supprimer("logo/a.png");
        assertThat(Files.exists(racine.resolve("logo/a.png"))).isFalse();
        stockage.supprimer("logo/a.png"); // sans effet
    }

    @Test
    void remplacerUnFichierEcraseLAncienSansLaisserDeTemporaire() throws Exception {
        var stockage = stockage();
        stockage.enregistrer("x.bin", new ByteArrayInputStream(new byte[] {1}), "application/octet-stream");
        stockage.enregistrer("x.bin", new ByteArrayInputStream(new byte[] {2, 3}), "application/octet-stream");

        assertThat(Files.readAllBytes(racine.resolve("x.bin"))).containsExactly(2, 3);
        try (var fichiers = Files.list(racine)) {
            assertThat(fichiers.map(p -> p.getFileName().toString())).containsExactly("x.bin");
        }
    }

    @Test
    void listerRenvoieLesClesTrieesAvecLeurDateEtIgnoreLesEcrituresEnCours() throws Exception {
        var stockage = stockage();
        stockage.enregistrer("2026/10/a.jpg", new ByteArrayInputStream(new byte[] {1}), "image/jpeg");
        stockage.enregistrer("prive/2026/10/b.jpg", new ByteArrayInputStream(new byte[] {1}), "image/jpeg");
        stockage.enregistrer("logo/c.png", new ByteArrayInputStream(new byte[] {1}), "image/png");
        Files.createDirectories(racine.resolve("2026/10"));
        Files.write(racine.resolve("2026/10/.envoi-123.tmp"), new byte[] {1}); // envoi en cours

        assertThat(stockage.lister("").stream().map(c -> c.cle()))
                .containsExactly("2026/10/a.jpg", "logo/c.png", "prive/2026/10/b.jpg");
        assertThat(stockage.lister("prive/").stream().map(c -> c.cle())).containsExactly("prive/2026/10/b.jpg");
        assertThat(stockage.lister("absent/")).isEmpty();
        assertThat(stockage.lister("").get(0).modifieLe())
                .isAfter(java.time.Instant.now().minusSeconds(60));
        for (var prefixe : new String[] {"../", "/etc", "a\\b"}) {
            assertThatThrownBy(() -> stockage.lister(prefixe)).isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Test
    void uneCleQuiSortDeLaRacineEstRefusee() {
        var stockage = stockage();
        for (var cle : new String[] {"../secret", "a/../../b", "/etc/passwd", "a\\b", "a\0b", "", ".."}) {
            assertThatThrownBy(() -> stockage.enregistrer(cle, new ByteArrayInputStream(new byte[0]), "x"))
                    .isInstanceOf(IllegalArgumentException.class);
            assertThatThrownBy(() -> stockage.urlPublique(cle)).isInstanceOf(IllegalArgumentException.class);
        }
    }
}
