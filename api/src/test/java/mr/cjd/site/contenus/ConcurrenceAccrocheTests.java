package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-016 : deux administrateurs qui modifient en même temps ne s'écrasent jamais en silence. */
class ConcurrenceAccrocheTests extends AccrocheIntegrationTest {

    @Test
    void versionPerimee() {
        var premier = sessionOuverte("ADMIN").navigateur();
        var second = sessionOuverte("ADMIN").navigateur();
        var versionLue = versionActuelle(second); // les deux ont chargé l'écran sur la version 0
        attendu(enregistrer(premier, saisieFrancaise().version(versionLue)), HttpStatus.OK);

        var reponse = enregistrer(
                second,
                saisieFrancaise()
                        .titre("Un autre titre", "ت")
                        .motValeur(null, null)
                        .version(versionLue));

        attendu(reponse, HttpStatus.CONFLICT);
        var probleme = json(reponse);
        assertThat(probleme.get("detail").asText())
                .isEqualTo("Une autre personne a modifié l'accroche. Rechargez la page.");
        assertThat(probleme.get("modifiePar").asText()).isEqualTo("Membre de test"); // un nom, jamais l'e-mail
        assertThat(probleme.get("modifieLe").asText()).isNotBlank();
        assertThat(probleme.toString()).doesNotContain("@exemple.test");
        // rien n'a été écrasé
        assertThat(json(lireAdmin(second)).get("travail").get("titre").get("fr").asText())
                .startsWith("Aidons chaque");
    }

    @Test
    void publierVersionPerimee() {
        var premier = sessionOuverte("ADMIN").navigateur();
        var second = sessionOuverte("ADMIN").navigateur();
        var versionLue = versionActuelle(second);
        attendu(enregistrer(premier, saisiePubliable().version(versionLue)), HttpStatus.OK);

        var reponse = publier(second, versionLue);

        attendu(reponse, HttpStatus.CONFLICT);
        assertThat(json(reponse).get("modifieLe").asText()).isNotBlank();
        assertThat(jdbc.queryForObject("select publie_le is null from accroche", Boolean.class))
                .isTrue();
    }

    @Test
    void courseReelle() throws Exception {
        var premier = sessionOuverte("ADMIN").navigateur();
        var second = sessionOuverte("ADMIN").navigateur();
        int version = versionActuelle(premier);
        var barriere = new CyclicBarrier(2);
        var executeur = Executors.newFixedThreadPool(2);
        try {
            var a = executeur.submit(() -> {
                barriere.await();
                return enregistrer(
                                premier,
                                saisieFrancaise()
                                        .titre("Titre A", "ا")
                                        .motValeur(null, null)
                                        .version(version))
                        .statut();
            });
            var b = executeur.submit(() -> {
                barriere.await();
                return enregistrer(
                                second,
                                saisieFrancaise()
                                        .titre("Titre B", "ب")
                                        .motValeur(null, null)
                                        .version(version))
                        .statut();
            });

            var statuts = java.util.List.of(a.get(30, TimeUnit.SECONDS), b.get(30, TimeUnit.SECONDS));

            assertThat(statuts).containsExactlyInAnyOrder(HttpStatus.OK.value(), HttpStatus.CONFLICT.value());
        } finally {
            executeur.shutdownNow();
        }
    }
}
