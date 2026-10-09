package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.media.api.UsageMedia;
import mr.cjd.site.media.domain.MediaCleanup;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** FR-016 : un média sans usage disparaît après 30 jours, un média réutilisé est gardé ; seul le périmètre du module est balayé. */
class MediaCleanupTests extends MediaIntegrationTest {

    @Autowired
    private MediaCleanup cleanup;

    /** Tronqué à la microseconde : c'est la précision de PostgreSQL, sinon l'arrondi fausse les comparaisons de dates. */
    private final Instant start = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);

    private UUID photo() {
        var browser = openSession("EDITOR").browser();
        return idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(900, 600)), "ACTION"));
    }

    private Instant unusedSince(UUID id) {
        var date = jdbc.queryForObject("select unused_since from media where id = ?", java.sql.Timestamp.class, id);
        return date == null ? null : date.toInstant();
    }

    private int media() {
        return jdbc.queryForObject("select count(*) from media", Integer.class);
    }

    @Test
    void mediaUnusedFor30DaysIsDeleted() {
        var id = photo();

        cleanup.execute(start); // premier passage : le délai commence
        assertThat(unusedSince(id)).isEqualTo(start);
        cleanup.execute(start.plus(Duration.ofDays(29))); // pas encore
        assertThat(media()).isEqualTo(1);
        assertThat(storedFiles()).isNotEmpty();

        cleanup.execute(start.plus(Duration.ofDays(30)));

        assertThat(media()).isZero();
        assertThat(storedFiles()).as("original, aperçu complet et versions").isEmpty();
        assertThat(auditLogActions()).contains("media.cleaned");
        // Acteur nul : c'est le système.
        assertThat(jdbc.queryForObject("select user_id from audit_log where action = 'media.cleaned'", UUID.class))
                .isNull();
    }

    @Test
    void mediaReusedBeforeDeadlineIsKept() {
        var id = photo();
        cleanup.execute(start);
        assertThat(unusedSince(id)).isNotNull();

        usages.declare(id, new UsageMedia("ACTION", "42", "Une action")); // réutilisé à J+10
        cleanup.execute(start.plus(Duration.ofDays(10)));
        assertThat(unusedSince(id)).as("le délai est annulé").isNull();

        usages.remove(id); // plus utilisé à J+11 : le délai repart de zéro
        cleanup.execute(start.plus(Duration.ofDays(11)));
        cleanup.execute(start.plus(Duration.ofDays(35))); // 24 jours seulement depuis le nouveau départ
        assertThat(media()).isEqualTo(1);
        cleanup.execute(start.plus(Duration.ofDays(41)));
        assertThat(media()).isZero();
    }

    @Test
    void usedMediaIsNeverDeleted() {
        var id = photo();
        usages.declare(id, new UsageMedia("ACTION", "42", "Une action"));

        for (int day : new int[] {0, 31, 90, 400}) {
            cleanup.execute(start.plus(Duration.ofDays(day)));
        }

        assertThat(media()).isEqualTo(1);
        assertThat(unusedSince(id)).isNull();
        assertThat(storedFiles()).isNotEmpty();
    }

    @Test
    void justUploadedMediaSurvivesFirstPass() {
        photo(); // envoyé il y a quelques secondes, pas encore rattaché à un contenu

        cleanup.execute(start.plus(Duration.ofDays(400))); // le premier passage ne fait que poser la date

        assertThat(media()).isEqualTo(1);
    }

    @Test
    void orphanFilesAreSwept() throws Exception {
        photo();
        var before = storedFiles();
        var publicOrphan = MEDIA.resolve("2026/10/orphelin-r1-480.webp");
        var privateOrphan = MEDIA.resolve("private/2026/10/orphelin.jpg");
        var recent = MEDIA.resolve("2026/10/en-cours.jpg");
        for (var file : new java.nio.file.Path[] {publicOrphan, privateOrphan, recent}) {
            Files.createDirectories(file.getParent());
            Files.write(file, new byte[] {1});
        }
        var old = FileTime.from(start.minus(Duration.ofDays(3)));
        Files.setLastModifiedTime(publicOrphan, old);
        Files.setLastModifiedTime(privateOrphan, old);

        cleanup.execute(start);

        assertThat(publicOrphan).doesNotExist();
        assertThat(privateOrphan).doesNotExist();
        assertThat(recent).as("un fichier récent peut être un envoi en cours").exists();
        assertThat(storedFiles()).containsAll(before); // aucun fichier légitime n'a été touché
    }

    @Test
    void sweepNeverTouchesSettingsLogo() throws Exception {
        var logo = MEDIA.resolve("logo/0199aaaa-bbbb-7ccc-8ddd-0123456789ab.png");
        var other = MEDIA.resolve("divers/fichier.txt");
        for (var file : new java.nio.file.Path[] {logo, other}) {
            Files.createDirectories(file.getParent());
            Files.write(file, new byte[] {1});
            Files.setLastModifiedTime(file, FileTime.from(start.minus(Duration.ofDays(400))));
        }

        cleanup.execute(start);
        cleanup.execute(start.plus(Duration.ofDays(400)));

        assertThat(logo)
                .as("le logo de la SPEC 002 n'appartient pas à ce module")
                .exists();
        assertThat(other).exists();
    }

    @Test
    void failureOnOneMediaDoesNotBlockOthers() {
        var first = photo();
        var second = photo();
        cleanup.execute(start);
        // On casse le premier : ses fichiers disparaissent déjà du disque, la suppression ne doit pas poser problème.
        storedFiles().stream()
                .filter(c -> c.contains(first.toString()))
                .forEach(c -> path(c).toFile().delete());

        cleanup.execute(start.plus(Duration.ofDays(31)));

        assertThat(media()).as("les deux médias sont traités").isZero();
        assertThat(storedFiles()).noneMatch(c -> c.contains(second.toString()));
    }

    @Test
    void fileDeletionFailureIsRetried() throws Exception {
        org.junit.jupiter.api.Assumptions.assumeFalse(
                "root".equals(System.getProperty("user.name")), "root ignore les droits d'écriture des dossiers");
        photo();
        cleanup.execute(start); // le délai commence
        var folders =
                storedFiles().stream().map(c -> path(c).getParent()).distinct().toList();
        var readOnly = java.nio.file.attribute.PosixFilePermissions.fromString("r-xr-xr-x");
        var write = java.nio.file.attribute.PosixFilePermissions.fromString("rwxr-xr-x");
        for (var folder : folders) {
            Files.setPosixFilePermissions(folder, readOnly); // la suppression des fichiers va échouer
        }
        try {
            cleanup.execute(start.plus(Duration.ofDays(31)));
        } finally {
            for (var folder : folders) {
                Files.setPosixFilePermissions(folder, write);
            }
        }

        // La ligne est partie, les fichiers sont restés : le passage a continué sans erreur.
        assertThat(media()).isZero();
        assertThat(storedFiles()).as("fichiers orphelins en attente").isNotEmpty();

        // La nuit suivante (dossiers de nouveau accessibles), le balayage des orphelins les supprime.
        cleanup.execute(start.plus(Duration.ofDays(33)));

        assertThat(storedFiles()).isEmpty();
    }
}
