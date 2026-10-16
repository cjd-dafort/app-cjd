package mr.cjd.site.media.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import mr.cjd.site.media.api.MediaStorage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class FileMediaStorageTests {

    @TempDir
    Path root;

    private MediaStorage storage() {
        return new FileMediaStorage(root.toString(), "/media/");
    }

    @Test
    void saveThenReadThenDelete() throws Exception {
        var storage = storage();
        var url = storage.save(
                "logo/a.png", new ByteArrayInputStream("abc".getBytes(StandardCharsets.UTF_8)), "image/png");

        assertThat(url.toString()).isEqualTo("/media/logo/a.png");
        assertThat(new String(storage.read("logo/a.png").readAllBytes(), StandardCharsets.UTF_8))
                .isEqualTo("abc");
        assertThat(Files.exists(root.resolve("logo/a.png"))).isTrue();

        storage.delete("logo/a.png");
        assertThat(Files.exists(root.resolve("logo/a.png"))).isFalse();
        storage.delete("logo/a.png"); // sans effet
    }

    @Test
    void replacingFileOverwritesOldOneWithoutLeavingTemporary() throws Exception {
        var storage = storage();
        storage.save("x.bin", new ByteArrayInputStream(new byte[] {1}), "application/octet-stream");
        storage.save("x.bin", new ByteArrayInputStream(new byte[] {2, 3}), "application/octet-stream");

        assertThat(Files.readAllBytes(root.resolve("x.bin"))).containsExactly(2, 3);
        try (var files = Files.list(root)) {
            assertThat(files.map(p -> p.getFileName().toString())).containsExactly("x.bin");
        }
    }

    @Test
    void listReturnsSortedKeysWithTheirDateAndIgnoresWritesInProgress() throws Exception {
        var storage = storage();
        storage.save("2026/10/a.jpg", new ByteArrayInputStream(new byte[] {1}), "image/jpeg");
        storage.save("private/2026/10/b.jpg", new ByteArrayInputStream(new byte[] {1}), "image/jpeg");
        storage.save("logo/c.png", new ByteArrayInputStream(new byte[] {1}), "image/png");
        Files.createDirectories(root.resolve("2026/10"));
        Files.write(root.resolve("2026/10/.envoi-123.tmp"), new byte[] {1}); // envoi en cours

        assertThat(storage.list("").stream().map(c -> c.key()))
                .containsExactly("2026/10/a.jpg", "logo/c.png", "private/2026/10/b.jpg");
        assertThat(storage.list("private/").stream().map(c -> c.key())).containsExactly("private/2026/10/b.jpg");
        assertThat(storage.list("absent/")).isEmpty();
        assertThat(storage.list("").get(0).updatedAt())
                .isAfter(java.time.Instant.now().minusSeconds(60));
        for (var prefix : new String[] {"../", "/etc", "a\\b"}) {
            assertThatThrownBy(() -> storage.list(prefix)).isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Test
    void keyEscapingRootIsRejected() {
        var storage = storage();
        for (var key : new String[] {"../secret", "a/../../b", "/etc/passwd", "a\\b", "a\0b", "", ".."}) {
            assertThatThrownBy(() -> storage.save(key, new ByteArrayInputStream(new byte[0]), "x"))
                    .isInstanceOf(IllegalArgumentException.class);
            assertThatThrownBy(() -> storage.urlPublic(key)).isInstanceOf(IllegalArgumentException.class);
        }
    }
}
