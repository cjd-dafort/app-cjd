package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** V003 : la table `media` s'applique sur base vide et ses contraintes protègent les règles de la spec. */
class MigrationV003Tests extends AuthIntegrationTest {

    private void inserer(String type, String emplacement, int poids) {
        var utilisateur = creerUtilisateur(adresse(), "ADMIN", "ACTIF");
        jdbc.update(
                "insert into media (id, nom_origine, type_mime, emplacement, largeur, hauteur, poids, variantes,"
                        + " televerse_par, created_at, updated_at, updated_by)"
                        + " values (?, 'a', ?, ?, 10, 10, ?, '[]'::jsonb, ?, now(), now(), ?)",
                UUID.randomUUID(),
                type,
                emplacement,
                poids,
                utilisateur,
                utilisateur);
    }

    @Test
    void laMigrationSAppliqueSurBaseVide() {
        var colonnes = jdbc.queryForList(
                "select column_name from information_schema.columns where table_name = 'media'", String.class);
        assertThat(colonnes)
                .contains("id", "cle_original", "recadrage", "revision", "variantes", "alt_fr", "alt_ar", "version");
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isZero();
    }

    @Test
    void uneLigneValideEstAcceptee() {
        inserer("image/jpeg", "ACTION", 1000);
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(1);
        jdbc.update("delete from media");
    }

    @Test
    void unSvgSurUnePhotoDeContenuEstRefuse() {
        assertThatThrownBy(() -> inserer("image/svg+xml", "ACTION", 1000))
                .isInstanceOf(DataIntegrityViolationException.class);
        inserer("image/svg+xml", "LOGO_PARTENAIRE", 1000); // autorisé sur un logo
        jdbc.update("delete from media");
    }

    @Test
    void unPoidsAuDessusDeQuinzeMoOuUnTypeInconnuEstRefuse() {
        assertThatThrownBy(() -> inserer("image/jpeg", "ACTION", 15_728_641))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> inserer("image/gif", "ACTION", 1000))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
