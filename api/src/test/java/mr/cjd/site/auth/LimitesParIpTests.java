package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Plafonds par IP sur les demandes et les ouvertures de lien (revue de sécurité, I3). */
class LimitesParIpTests extends AuthIntegrationTest {

    @Test
    void lesDemandesDeLienSontLimiteesParIpMemeAvecDesAdressesDifferentes() {
        var attaquant = navigateur().depuisIp("203.0.113.50");
        for (int i = 0; i < 20; i++) {
            assertThat(attaquant
                            .post("/api/auth/lien", json("email", adresse()))
                            .statut())
                    .isEqualTo(202);
        }

        var refus = attaquant.post("/api/auth/lien", json("email", adresse()));
        assertThat(refus.statut()).isEqualTo(429);
        assertThat(refus.entete("Retry-After")).isNotNull();
        // Un autre visiteur n'est pas touché.
        assertThat(navigateur()
                        .depuisIp("203.0.113.51")
                        .post("/api/auth/lien", json("email", adresse()))
                        .statut())
                .isEqualTo(202);
    }

    @Test
    void lOuvertureDeLiensEstLimiteeParIp() {
        var visiteur = navigateur().depuisIp("203.0.113.60");
        for (int i = 0; i < 30; i++) {
            assertThat(visiteur.post("/api/auth/lien/" + "Z".repeat(43), "{}").statut())
                    .isEqualTo(410);
        }
        assertThat(visiteur.post("/api/auth/lien/" + "Z".repeat(43), "{}").statut())
                .isEqualTo(429);
        assertThat(navigateur()
                        .depuisIp("203.0.113.61")
                        .post("/api/auth/lien/" + "Z".repeat(43), "{}")
                        .statut())
                .isEqualTo(410);
    }
}
