package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import mr.cjd.site.contenus.infra.JetonApercu;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US1 : « Aperçu » ouvre la vraie page avec la version de travail grâce à un jeton signé et court (FR-005, R-04). */
class ApercuAccrocheTests extends AccrocheIntegrationTest {

    @Autowired
    private JetonApercu jetons;

    private String jetonDe(String url) {
        return url.substring(url.indexOf("apercu=") + "apercu=".length());
    }

    private String lienApercu(mr.cjd.site.auth.ClientHttp admin, String langue) {
        var reponse = admin.get("/api/admin/accroche/apercu?lang=" + langue);
        attendu(reponse, HttpStatus.OK);
        assertThat(reponse.entete("Cache-Control")).contains("no-store");
        return json(reponse).get("url").asText();
    }

    @Test
    void brouillonAvecJetonValide() {
        var admin = sessionOuverte("ADMIN").navigateur();
        enregistrerEtLireVersion(
                admin, saisiePubliable().titre("Titre en préparation", "ت").motValeur(null, null));

        var url = lienApercu(admin, "fr");

        assertThat(url).startsWith("http://localhost:4200/fr?apercu=");
        var reponse = lirePublic("fr", jetonDe(url));
        attendu(reponse, HttpStatus.OK);
        assertThat(json(reponse).get("titre").asText()).isEqualTo("Titre en préparation");
        assertThat(json(reponse).get("apercu").asBoolean()).isTrue();
        assertThat(reponse.entete("Cache-Control")).contains("no-store");
    }

    @Test
    void lAdresseDApercuSuitLaLangueDemandee() {
        var admin = sessionOuverte("ADMIN").navigateur();

        assertThat(lienApercu(admin, "ar")).startsWith("http://localhost:4200/ar?apercu=");
    }

    @Test
    void jetonValideSansSession() {
        var admin = sessionOuverte("ADMIN").navigateur();
        enregistrerEtLireVersion(
                admin, saisiePubliable().titre("Titre en préparation", "ت").motValeur(null, null));
        var jeton = jetonDe(lienApercu(admin, "fr"));

        // US1-6 : une autre personne, sans aucune session, ouvre le lien avant son expiration
        var autrePersonne = navigateur().get("/api/public/accroche?lang=fr&apercu=" + jeton);

        assertThat(json(autrePersonne).get("titre").asText()).isEqualTo("Titre en préparation");
        assertThat(json(autrePersonne).get("apercu").asBoolean()).isTrue();
    }

    @Test
    void jetonExpire() {
        var admin = sessionOuverte("ADMIN").navigateur();
        enregistrerEtLireVersion(
                admin, saisiePubliable().titre("Titre en préparation", "ت").motValeur(null, null));
        var expire = jetons.creer(Instant.now().minusSeconds(1));

        var reponse = lirePublic("fr", expire);

        attendu(reponse, HttpStatus.OK); // jamais d'erreur : la version publiée, sans bandeau
        assertThat(json(reponse).get("titre").isNull()).isTrue();
        assertThat(json(reponse).get("apercu").asBoolean()).isFalse();
        assertThat(reponse.entete("Cache-Control")).contains("max-age=30");
    }

    @Test
    void jetonFalsifie() {
        var admin = sessionOuverte("ADMIN").navigateur();
        enregistrerEtLireVersion(
                admin, saisiePubliable().titre("Titre en préparation", "ت").motValeur(null, null));
        var jeton = jetonDe(lienApercu(admin, "fr"));
        var derniere = jeton.charAt(jeton.length() - 1);
        var falsifie = jeton.substring(0, jeton.length() - 1) + (derniere == 'A' ? 'B' : 'A');

        var reponse = lirePublic("fr", falsifie);

        attendu(reponse, HttpStatus.OK);
        assertThat(json(reponse).get("titre").isNull()).isTrue();
        assertThat(json(reponse).get("apercu").asBoolean()).isFalse();
    }

    @Test
    void jetonAbsentOuVide() {
        var admin = sessionOuverte("ADMIN").navigateur();
        enregistrerEtLireVersion(
                admin, saisiePubliable().titre("Titre en préparation", "ت").motValeur(null, null));

        for (var reponse : new mr.cjd.site.auth.ClientHttp.Reponse[] {
            navigateur().get("/api/public/accroche?lang=fr"),
            navigateur().get("/api/public/accroche?lang=fr&apercu="),
            navigateur().get("/api/public/accroche?lang=fr&apercu=n-importe-quoi"),
            navigateur().get("/api/public/accroche?lang=fr&apercu=" + "x".repeat(2000))
        }) {
            attendu(reponse, HttpStatus.OK);
            assertThat(json(reponse).get("titre").isNull()).isTrue();
            assertThat(json(reponse).get("apercu").asBoolean()).isFalse();
        }
    }

    @Test
    void apercuNeFuitPasDansLeCache() {
        var admin = sessionOuverte("ADMIN").navigateur();
        lirePublic("fr"); // cache : rien de publié
        enregistrerEtLireVersion(
                admin, saisiePubliable().titre("Titre en préparation", "ت").motValeur(null, null));
        var jeton = jetonDe(lienApercu(admin, "fr"));

        assertThat(json(lirePublic("fr", jeton)).get("titre").asText()).isEqualTo("Titre en préparation");

        // la lecture suivante, sans jeton, ne doit pas voir l'aperçu
        assertThat(json(lirePublic("fr")).get("titre").isNull()).isTrue();
    }

    @Test
    void langueInconnue() {
        var admin = sessionOuverte("ADMIN").navigateur();

        var reponse = admin.get("/api/admin/accroche/apercu?lang=de");

        attendu(reponse, HttpStatus.BAD_REQUEST);
        assertThat(json(reponse).get("detail").asText()).isEqualTo("La langue demandée doit être « fr » ou « ar ».");
    }
}
