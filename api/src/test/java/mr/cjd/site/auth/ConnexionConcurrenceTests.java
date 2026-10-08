package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;

/** Course sur la limite d'essais et plafond des hachages simultanés (revue de sécurité, I1). */
class ConnexionConcurrenceTests extends AuthIntegrationTest {

    @Test
    void desEssaisSimultanesNeDepassentPasLaLimiteDeCinq() throws Exception {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        definirMotDePasse(email, "un-bon-mot-de-passe");
        var executeur = Executors.newFixedThreadPool(24);
        var depart = new CountDownLatch(1);
        var statuts = new ArrayList<Integer>();
        try {
            var taches = new ArrayList<java.util.concurrent.Future<Integer>>();
            for (int i = 0; i < 24; i++) {
                var visiteur = navigateur().depuisIp("198.51.100." + (i + 1));
                visiteur.get("/api/auth/moi"); // le jeton CSRF est obtenu avant le départ
                taches.add(executeur.submit(() -> {
                    depart.await();
                    return visiteur.post("/api/auth/connexion", identifiants(email, "mauvais-mot-de-passe"))
                            .statut();
                }));
            }
            depart.countDown();
            for (var tache : taches) {
                statuts.add(tache.get());
            }
        } finally {
            executeur.shutdownNow();
        }

        // Même depuis 24 adresses IP différentes, le compteur de l'adresse e-mail limite à 5 essais.
        assertThat(statuts.stream().filter(s -> s == 401).count()).isEqualTo(5);
        assertThat(statuts.stream().filter(s -> s == 429).count()).isEqualTo(19);
        assertThat(statuts).containsOnly(401, 429);
    }

    @Test
    void uneConnexionReussieNeConsommePasLesEssais() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        definirMotDePasse(email, "un-bon-mot-de-passe");

        // 12 connexions réussies de suite : la limite de 5 ne compte que les échecs.
        List<Integer> statuts = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            statuts.add(navigateur()
                    .post("/api/auth/connexion", identifiants(email, "un-bon-mot-de-passe"))
                    .statut());
        }
        assertThat(statuts).containsOnly(200);
    }

    @Test
    void lesChampsTropLongsSontRefuses() {
        var tropLong = "a".repeat(129);
        assertThat(navigateur()
                        .post("/api/auth/connexion", identifiants(adresse(), tropLong))
                        .statut())
                .isEqualTo(400);
        var adresseTropLongue = "a".repeat(250) + "@exemple.test";
        assertThat(navigateur()
                        .post("/api/auth/lien", json("email", adresseTropLongue))
                        .statut())
                .isEqualTo(400);
        assertThat(navigateur()
                        .post("/api/auth/connexion", identifiants(adresseTropLongue, "x"))
                        .statut())
                .isEqualTo(400);
    }
}
