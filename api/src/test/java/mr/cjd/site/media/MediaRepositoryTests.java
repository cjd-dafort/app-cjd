package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.media.domain.Crop;
import mr.cjd.site.media.domain.Media;
import mr.cjd.site.media.domain.MediaVariant;
import mr.cjd.site.media.domain.Slot;
import mr.cjd.site.media.infra.MediaRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** L'entité `Media` s'enregistre et se relit telle quelle (colonnes JSON, version, UUID v7). */
class MediaRepositoryTests extends AuthIntegrationTest {

    @Autowired
    private MediaRepository mediaRepository;

    @Test
    void mediaIsSavedAndReadBack() {
        var author = createUser(address(), "EDITOR", "ACTIVE");
        var now = Instant.parse("2026-10-09T10:00:00Z");
        var variants = List.of(new MediaVariant(960, 640, "webp", "2026/10/x-r1-960.webp", 70000));
        var media = Media.create(
                "photo.jpg",
                "image/jpeg",
                Slot.ACTION,
                4000,
                3000,
                6_000_000,
                "private/2026/10/x.jpg",
                variants,
                author,
                now);

        var saved = mediaRepository.saveAndFlush(media);
        var reread = mediaRepository.findById(saved.getId()).orElseThrow();

        assertThat(reread.getId()).isNotNull();
        assertThat(reread.getId().version()).isEqualTo(7);
        assertThat(reread.getVariants()).isEqualTo(variants);
        assertThat(reread.getCrop()).isNull();
        assertThat(reread.getRevision()).isEqualTo(1);
        assertThat(reread.getSlot()).isEqualTo(Slot.ACTION);

        reread.crop(new Crop(10, 20, 3000, 2000), null, variants, List.of(), author, now.plusSeconds(5));
        reread.describe("  Les jeunes du club  ", " ", author, now.plusSeconds(5));
        mediaRepository.saveAndFlush(reread);
        var updated = mediaRepository.findById(reread.getId()).orElseThrow();
        assertThat(updated.getCrop()).isEqualTo(new Crop(10, 20, 3000, 2000));
        assertThat(updated.getRevision()).isEqualTo(2);
        assertThat(updated.getAltFr()).isEqualTo("Les jeunes du club");
        assertThat(updated.getAltAr()).isNull();
        assertThat(updated.getVersion()).isGreaterThan(0);
    }
}
