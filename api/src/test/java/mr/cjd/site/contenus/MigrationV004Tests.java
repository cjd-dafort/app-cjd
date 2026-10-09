package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** V004 : la table `accroche` s'applique sur base vide, n'a qu'une ligne et refuse ce que la spec interdit. */
class MigrationV004Tests extends AuthIntegrationTest {

    private void definir(String colonne, String valeur) {
        jdbc.update("update accroche set " + colonne + " = ? where id = 1", valeur);
    }

    @Test
    void uneSeuleLigneVideEstCreeeParLaMigration() {
        var lignes = jdbc.queryForList("select * from accroche");

        assertThat(lignes).hasSize(1);
        var ligne = lignes.get(0);
        assertThat(((Number) ligne.get("id")).intValue()).isEqualTo(1);
        assertThat(ligne.get("statut")).isEqualTo("BROUILLON");
        assertThat(ligne.get("version")).isEqualTo(0);
        for (var colonne : new String[] {
            "titre_fr", "titre_ar", "mot_valeur_fr", "mot_valeur_ar", "intro_fr", "intro_ar", "bouton1_fr",
            "bouton1_ar", "bouton2_fr", "bouton2_ar", "photo_id", "brouillon", "publie_le", "modifie_le"
        }) {
            assertThat(ligne.get(colonne)).as(colonne).isNull();
        }
    }

    @Test
    void uneDeuxiemeLigneEstRefusee() {
        assertThatThrownBy(() -> jdbc.update("insert into accroche (id, statut) values (2, 'BROUILLON')"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void lesLimitesDeLongueurSontRespecteesParLaBase() {
        definir("titre_fr", "t".repeat(90));
        definir("intro_ar", "ا".repeat(220));
        definir("bouton1_fr", "b".repeat(24));

        assertThatThrownBy(() -> definir("titre_fr", "t".repeat(91)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> definir("mot_valeur_ar", "م".repeat(91)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> definir("intro_fr", "i".repeat(221)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> definir("bouton1_fr", "b".repeat(25)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> definir("bouton2_ar", "ب".repeat(25)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unTexteBlancEstRefuse() {
        assertThatThrownBy(() -> definir("titre_fr", "   ")).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> definir("intro_ar", "")).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unStatutInconnuEstRefuse() {
        assertThatThrownBy(() -> jdbc.update("update accroche set statut = 'PROGRAMME' where id = 1"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
