package mr.cjd.site.contenus;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.medias.api.FournisseurUsageMedias;
import mr.cjd.site.medias.api.UsageMedia;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/**
 * La photo de l'accroche compte comme un usage, publiée **et** en brouillon : sans cela, le nettoyage des médias
 * supprimerait au bout de 30 jours une photo en ligne ou en préparation (SPEC 003, FR-011 et FR-016 ; R-10).
 */
class AccrocheMediaUsageTests extends AccrocheIntegrationTest {

    @Autowired
    private ObjectProvider<FournisseurUsageMedias> fournisseurs;

    private List<UsageMedia> usagesDe(UUID mediaId) {
        return fournisseurs.stream().flatMap(f -> f.usagesDe(mediaId).stream()).toList();
    }

    @Test
    void laPhotoPublieeEstUnUsage() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoAccroche(admin);
        jdbc.update("update accroche set photo_id = ? where id = 1", photo);

        assertThat(usagesDe(photo)).containsExactly(new UsageMedia("ACCROCHE", "1", "Accroche de la page d'accueil"));
    }

    @Test
    void laPhotoDuBrouillonSeuleEstUnUsage() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoAccroche(admin);
        jdbc.update(
                "update accroche set brouillon = ?::jsonb, statut = 'BROUILLON' where id = 1",
                "{\"photoId\":\"" + photo + "\"}");

        assertThat(usagesDe(photo)).hasSize(1);
        assertThat(usagesDe(photo).get(0).type()).isEqualTo("ACCROCHE");
    }

    @Test
    void unAutreMediaNEstPasUnUsage() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var utilisee = photoAccroche(admin);
        var libre = photoAccroche(admin);
        jdbc.update("update accroche set photo_id = ? where id = 1", utilisee);

        assertThat(usagesDe(libre)).isEmpty();
        assertThat(usagesDe(UUID.randomUUID())).isEmpty();
    }

    @Test
    void uneSuppressionDeLaPhotoDeLAccrocheEstRefusee() {
        var admin = sessionOuverte("ADMIN").navigateur();
        var photo = photoAccroche(admin);
        jdbc.update("update accroche set photo_id = ? where id = 1", photo);

        var reponse = admin.appeler("DELETE", "/api/admin/medias/" + photo, "");

        attendu(reponse, HttpStatus.CONFLICT);
        assertThat(reponse.corps()).contains("Accroche de la page d'accueil").contains("\"type\":\"ACCROCHE\"");
        assertThat(jdbc.queryForObject("select count(*) from media where id = ?", Integer.class, photo))
                .isEqualTo(1);
    }
}
