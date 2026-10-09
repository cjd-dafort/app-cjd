package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.media.api.MediaUsageProvider;
import mr.cjd.site.media.api.UsageMedia;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/**
 * La photo de l'accroche compte comme un usage, publiée **et** en brouillon : sans cela, le nettoyage des médias
 * supprimerait au bout de 30 jours une photo en ligne ou en préparation (SPEC 003, FR-011 et FR-016 ; R-10).
 */
class HeroMediaUsageTests extends HeroIntegrationTest {

    @Autowired
    private ObjectProvider<MediaUsageProvider> providers;

    private List<UsageMedia> usagesDe(UUID mediaId) {
        return providers.stream().flatMap(f -> f.usagesDe(mediaId).stream()).toList();
    }

    @Test
    void publishedPhotoIsAUsage() {
        var admin = openSession("ADMIN").browser();
        var photo = heroPhoto(admin);
        jdbc.update("update hero set photo_id = ? where id = 1", photo);

        assertThat(usagesDe(photo)).containsExactly(new UsageMedia("HERO", "1", "Accroche de la page d'accueil"));
    }

    @Test
    void draftOnlyPhotoIsAUsage() {
        var admin = openSession("ADMIN").browser();
        var photo = heroPhoto(admin);
        jdbc.update(
                "update hero set draft = ?::jsonb, status = 'DRAFT' where id = 1", "{\"photoId\":\"" + photo + "\"}");

        assertThat(usagesDe(photo)).hasSize(1);
        assertThat(usagesDe(photo).get(0).type()).isEqualTo("HERO");
    }

    @Test
    void anotherMediaIsNotAUsage() {
        var admin = openSession("ADMIN").browser();
        var used = heroPhoto(admin);
        var free = heroPhoto(admin);
        jdbc.update("update hero set photo_id = ? where id = 1", used);

        assertThat(usagesDe(free)).isEmpty();
        assertThat(usagesDe(UUID.randomUUID())).isEmpty();
    }

    @Test
    void deletingHeroPhotoIsRejected() {
        var admin = openSession("ADMIN").browser();
        var photo = heroPhoto(admin);
        jdbc.update("update hero set photo_id = ? where id = 1", photo);

        var response = admin.call("DELETE", "/api/admin/media/" + photo, "");

        expected(response, HttpStatus.CONFLICT);
        assertThat(response.body()).contains("Accroche de la page d'accueil").contains("\"type\":\"HERO\"");
        assertThat(jdbc.queryForObject("select count(*) from media where id = ?", Integer.class, photo))
                .isEqualTo(1);
    }
}
