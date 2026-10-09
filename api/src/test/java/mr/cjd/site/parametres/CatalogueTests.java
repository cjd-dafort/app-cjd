package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.parametres.domaine.CleParametre;
import org.junit.jupiter.api.Test;

/** Le catalogue du code et les lignes de la table décrivent exactement les mêmes paramètres (R-02). */
class CatalogueTests extends AuthIntegrationTest {

    @Test
    void leCatalogueDuCodeEstIdentiqueALaTable() {
        List<Map<String, Object>> lignes = jdbc.queryForList(
                "select cle, groupe, type, obligatoire, sensible, repere from parametre order by cle");

        assertThat(lignes).hasSize(CleParametre.values().length);
        for (var ligne : lignes) {
            var cle = CleParametre.depuis((String) ligne.get("cle")).orElseThrow();
            assertThat(ligne.get("groupe")).as(cle.cle()).isEqualTo(cle.groupe().name());
            assertThat(ligne.get("type")).as(cle.cle()).isEqualTo(cle.type().name());
            assertThat(ligne.get("obligatoire")).as(cle.cle()).isEqualTo(cle.obligatoire());
            assertThat(ligne.get("sensible")).as(cle.cle()).isEqualTo(cle.sensible());
            assertThat(ligne.get("repere")).as(cle.cle()).isEqualTo(cle.repere());
        }
    }

    @Test
    void lesChampsFacultatifsNOntPasDeRepere() {
        for (var cle : CleParametre.values()) {
            assertThat(cle.repere().isEmpty()).as(cle.cle()).isEqualTo(!cle.obligatoire());
        }
    }

    @Test
    void lesClesPubliquesDesParametresBilinguesSontResolues() {
        assertThat(CleParametre.SIEGE_FR.clePublique()).isEqualTo("siege");
        assertThat(CleParametre.SIEGE_AR.clePublique()).isEqualTo("siege");
        assertThat(CleParametre.NOM_FR.clePublique()).isEqualTo("nom");
        assertThat(CleParametre.DON_BANKILY.clePublique()).isEqualTo("don_bankily");
        assertThat(CleParametre.EMAIL_DESTINATAIRE_MESSAGES.publique()).isFalse();
    }
}
