package mr.cjd.site.media.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class StorageKeysTests {

    private final StorageKeys keys = new StorageKeys(Clock.system(ZoneId.of("Africa/Nouakchott")));
    private final UUID id = UUID.fromString("01999999-aaaa-7bbb-8ccc-0123456789ab");

    @Test
    void keysFollowTheSearchFormats() {
        var upload = Instant.parse("2026-10-09T10:00:00Z");
        assertThat(keys.version(id, upload, 1, 960, "webp")).isEqualTo("2026/10/" + id + "-r1-960.webp");
        assertThat(keys.version(id, upload, 3, 480, "jpg")).isEqualTo("2026/10/" + id + "-r3-480.jpg");
        assertThat(keys.svg(id, upload)).isEqualTo("2026/10/" + id + "-r1.svg");
        assertThat(keys.original(id, upload, "jpg")).isEqualTo("private/2026/10/" + id + ".jpg");
    }

    @Test
    void differentRevisionGivesAnotherName() {
        var upload = Instant.parse("2026-10-09T10:00:00Z");
        assertThat(keys.version(id, upload, 1, 960, "webp")).isNotEqualTo(keys.version(id, upload, 2, 960, "webp"));
    }

    @Test
    void folderFollowsUploadMonthInClubTimezone() {
        // Nouakchott = UTC+0 : le 31 octobre à 23 h 59 reste en octobre, le 1er novembre à 00 h 00 passe en novembre.
        assertThat(keys.original(id, Instant.parse("2026-10-31T23:59:59Z"), "png"))
                .contains("/2026/10/");
        assertThat(keys.original(id, Instant.parse("2026-11-01T00:00:00Z"), "png"))
                .contains("/2026/11/");
    }

    @Test
    void versionKeyNeverStartsWithPrivateFolder() {
        var upload = Instant.parse("2026-10-09T10:00:00Z");
        assertThat(keys.version(id, upload, 1, 480, "webp")).doesNotStartWith(StorageKeys.PRIVATE_PREFIX);
        assertThat(keys.svg(id, upload)).doesNotStartWith(StorageKeys.PRIVATE_PREFIX);
    }
}
