package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4-6, SC-006 : chaque enregistrement accepté et chaque publication laissent une trace, sans le texte. */
class JournalAccrocheTests extends AccrocheIntegrationTest {

    private List<Map<String, Object>> lignes(String action) {
        return jdbc.queryForList(
                "select utilisateur_id, action, type_contenu, contenu_id, libelle, cree_le from journal where action = ?"
                        + " order by id",
                action);
    }

    @Test
    void unEnregistrementAccepteLaisseUneEntree() {
        var session = sessionOuverte("ADMIN");

        var version = enregistrerEtLireVersion(session.navigateur(), saisiePubliable());

        var entrees = lignes("accroche.enregistree");
        assertThat(entrees).hasSize(1);
        assertThat(entrees.get(0).get("utilisateur_id")).isEqualTo(session.id());
        assertThat(entrees.get(0).get("type_contenu")).isEqualTo("ACCROCHE");
        assertThat(entrees.get(0).get("cree_le")).isNotNull();
        assertThat(version).isGreaterThanOrEqualTo(0);
    }

    @Test
    void unEnregistrementSansChangementLaisseAussiUneEntree() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var saisie = saisiePubliable();
        var version = enregistrerEtLireVersion(admin, saisie);

        attendu(enregistrer(admin, saisie.version(version)), HttpStatus.OK); // identique : « modifié ou non »

        assertThat(lignes("accroche.enregistree")).hasSize(2);
    }

    @Test
    void unePublicationLaisseUneEntree() {
        var session = sessionOuverte("ADMIN");
        var admin = session.navigateur();
        var version = enregistrerEtLireVersion(admin, saisiePubliable());

        attendu(publier(admin, version), HttpStatus.OK);

        var entrees = lignes("accroche.publiee");
        assertThat(entrees).hasSize(1);
        assertThat(entrees.get(0).get("utilisateur_id")).isEqualTo(session.id());
        assertThat(entrees.get(0).get("type_contenu")).isEqualTo("ACCROCHE");
    }

    @Test
    void unRefusNeLaisseAucuneEntree() {
        var admin = sessionOuverte("ADMIN").navigateur();

        // 422 : champ trop long ; 409 : mauvaise version ; 422 : publication sans les champs français.
        attendu(
                enregistrer(admin, saisieFrancaise().version(0).bouton1("b".repeat(25), "ب")),
                HttpStatus.UNPROCESSABLE_CONTENT);
        attendu(enregistrer(admin, saisieFrancaise().version(7)), HttpStatus.CONFLICT);
        var version = enregistrerEtLireVersion(admin, new Saisie().titre("Un titre seul", null));
        attendu(publier(admin, version), HttpStatus.UNPROCESSABLE_CONTENT);

        assertThat(lignes("accroche.publiee")).isEmpty();
        assertThat(lignes("accroche.enregistree")).hasSize(1); // seul l'enregistrement du titre seul a réussi
    }

    @Test
    void aucunLibelleNeContientLeTexteDeLAccroche() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var version = enregistrerEtLireVersion(admin, saisiePubliable());
        attendu(publier(admin, version), HttpStatus.OK);

        var libelles = jdbc.queryForList(
                "select libelle from journal where type_contenu = 'ACCROCHE' order by id", String.class);

        assertThat(libelles).isNotEmpty();
        for (var libelle : libelles) {
            assertThat(libelle).doesNotContain("Aidons", "réussir", "Faire un don", "Devenir bénévole", "لنساعد");
        }
    }
}
