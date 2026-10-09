package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4 : l'état de l'accroche — brouillon, publié, modifications non publiées, auteur et date (FR-010). */
class EtatAccrocheTests extends AccrocheIntegrationTest {

    @Test
    void repereTantQueJamaisPubliee() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(admin, saisiePubliable());

        // US4-7 : jamais publiée → l'écran en tire « le site affiche encore des repères ».
        assertThat(json(lireAdmin(admin)).get("publieLe").isNull()).isTrue();

        attendu(publier(admin, version), HttpStatus.OK);
        assertThat(json(lireAdmin(admin)).get("publieLe").isNull()).isFalse();
    }

    @Test
    void brouillon() {
        var admin = sessionOuverte("ADMIN").navigateur();

        assertThat(json(lireAdmin(admin)).get("statut").asText()).isEqualTo("BROUILLON");
        enregistrerEtLireVersion(admin, saisiePubliable());
        assertThat(json(lireAdmin(admin)).get("statut").asText()).isEqualTo("BROUILLON"); // US4-1 : jamais publiée
    }

    @Test
    void publie() {
        var admin = sessionOuverte("ADMIN").navigateur();
        attendu(publier(admin, enregistrerEtLireVersion(admin, saisiePubliable())), HttpStatus.OK);

        assertThat(json(lireAdmin(admin)).get("statut").asText()).isEqualTo("PUBLIE"); // US4-2
    }

    @Test
    void modificationsNonPubliees() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var saisie = saisiePubliable();
        attendu(publier(admin, enregistrerEtLireVersion(admin, saisie)), HttpStatus.OK);

        enregistrerEtLireVersion(admin, saisie.bouton1("Soutenir le club", "ادعم النادي"));

        assertThat(json(lireAdmin(admin)).get("statut").asText()).isEqualTo("PUBLIE_MODIFIE"); // US4-3
    }

    @Test
    void retourALIdentique() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var saisie = saisiePubliable();
        attendu(publier(admin, enregistrerEtLireVersion(admin, saisie)), HttpStatus.OK);
        enregistrerEtLireVersion(admin, saisie.bouton1("Soutenir le club", "ادعم النادي"));

        // On remet exactement la version publiée : plus de différence, donc « Publié ».
        enregistrerEtLireVersion(admin, saisie.bouton1("Faire un don", "تبرّع الآن"));

        assertThat(json(lireAdmin(admin)).get("statut").asText()).isEqualTo("PUBLIE");
    }

    @Test
    void auteurEtDate() {
        var session = sessionOuverte("ADMIN");
        var admin = session.navigateur();
        var version = enregistrerEtLireVersion(admin, saisiePubliable());

        var enregistree = json(lireAdmin(admin));
        // US4-4 : le nom d'affichage, jamais l'adresse e-mail.
        assertThat(enregistree.get("modifiePar").asText()).isEqualTo("Membre de test");
        assertThat(enregistree.toString()).doesNotContain(session.email()).doesNotContain("@");
        assertThat(enregistree.get("modifieLe").asText()).isNotBlank();
        assertThat(enregistree.get("publiePar").isNull()).isTrue();
        assertThat(enregistree.get("publieLe").isNull()).isTrue();

        attendu(publier(admin, version), HttpStatus.OK);
        var publiee = json(lireAdmin(admin));
        assertThat(publiee.get("publiePar").asText()).isEqualTo("Membre de test");
        assertThat(publiee.get("publieLe").asText()).isNotBlank();
    }

    @Test
    void versionDeTravailEffective() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var saisie = saisiePubliable();
        attendu(publier(admin, enregistrerEtLireVersion(admin, saisie)), HttpStatus.OK);

        // Sans brouillon : la version publiée.
        assertThat(json(lireAdmin(admin))
                        .get("travail")
                        .get("bouton1")
                        .get("fr")
                        .asText())
                .isEqualTo("Faire un don");

        // Avec un brouillon : le brouillon, alors que le site garde la version publiée.
        enregistrerEtLireVersion(admin, saisie.bouton1("Soutenir le club", "ادعم النادي"));
        assertThat(json(lireAdmin(admin))
                        .get("travail")
                        .get("bouton1")
                        .get("fr")
                        .asText())
                .isEqualTo("Soutenir le club");
        assertThat(json(lirePublic("fr")).get("bouton1").asText()).isEqualTo("Faire un don");
    }
}
