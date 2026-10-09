package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.medias.api.UsageMedia;
import mr.cjd.site.medias.domaine.NettoyageMedias;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** FR-016 : un média sans usage disparaît après 30 jours, un média réutilisé est gardé ; seul le périmètre du module est balayé. */
class NettoyageMediasTests extends MediasIntegrationTest {

    @Autowired
    private NettoyageMedias nettoyage;

    /** Tronqué à la microseconde : c'est la précision de PostgreSQL, sinon l'arrondi fausse les comparaisons de dates. */
    private final Instant debut = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);

    private UUID photo() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        return idDe(envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(900, 600)), "ACTION"));
    }

    private Instant inutiliseDepuis(UUID id) {
        var date = jdbc.queryForObject("select inutilise_depuis from media where id = ?", java.sql.Timestamp.class, id);
        return date == null ? null : date.toInstant();
    }

    private int medias() {
        return jdbc.queryForObject("select count(*) from media", Integer.class);
    }

    @Test
    void unMediaInutiliseDepuis30JoursEstSupprime() {
        var id = photo();

        nettoyage.executer(debut); // premier passage : le délai commence
        assertThat(inutiliseDepuis(id)).isEqualTo(debut);
        nettoyage.executer(debut.plus(Duration.ofDays(29))); // pas encore
        assertThat(medias()).isEqualTo(1);
        assertThat(fichiersStockes()).isNotEmpty();

        nettoyage.executer(debut.plus(Duration.ofDays(30)));

        assertThat(medias()).isZero();
        assertThat(fichiersStockes()).as("original, aperçu complet et versions").isEmpty();
        assertThat(actionsDuJournal()).contains("media.nettoye");
        // Acteur nul : c'est le système.
        assertThat(jdbc.queryForObject("select utilisateur_id from journal where action = 'media.nettoye'", UUID.class))
                .isNull();
    }

    @Test
    void unMediaReutiliseAvantLEcheanceEstConserve() {
        var id = photo();
        nettoyage.executer(debut);
        assertThat(inutiliseDepuis(id)).isNotNull();

        usages.declarer(id, new UsageMedia("ACTION", "42", "Une action")); // réutilisé à J+10
        nettoyage.executer(debut.plus(Duration.ofDays(10)));
        assertThat(inutiliseDepuis(id)).as("le délai est annulé").isNull();

        usages.retirer(id); // plus utilisé à J+11 : le délai repart de zéro
        nettoyage.executer(debut.plus(Duration.ofDays(11)));
        nettoyage.executer(debut.plus(Duration.ofDays(35))); // 24 jours seulement depuis le nouveau départ
        assertThat(medias()).isEqualTo(1);
        nettoyage.executer(debut.plus(Duration.ofDays(41)));
        assertThat(medias()).isZero();
    }

    @Test
    void unMediaUtiliseNEstJamaisSupprime() {
        var id = photo();
        usages.declarer(id, new UsageMedia("ACTION", "42", "Une action"));

        for (int jour : new int[] {0, 31, 90, 400}) {
            nettoyage.executer(debut.plus(Duration.ofDays(jour)));
        }

        assertThat(medias()).isEqualTo(1);
        assertThat(inutiliseDepuis(id)).isNull();
        assertThat(fichiersStockes()).isNotEmpty();
    }

    @Test
    void unMediaTouteJusteEnvoyeSurvitAuPremierPassage() {
        photo(); // envoyé il y a quelques secondes, pas encore rattaché à un contenu

        nettoyage.executer(debut.plus(Duration.ofDays(400))); // le premier passage ne fait que poser la date

        assertThat(medias()).isEqualTo(1);
    }

    @Test
    void lesFichiersOrphelinsSontBalayes() throws Exception {
        photo();
        var avant = fichiersStockes();
        var orphelinPublic = MEDIAS.resolve("2026/10/orphelin-r1-480.webp");
        var orphelinPrive = MEDIAS.resolve("prive/2026/10/orphelin.jpg");
        var recent = MEDIAS.resolve("2026/10/en-cours.jpg");
        for (var fichier : new java.nio.file.Path[] {orphelinPublic, orphelinPrive, recent}) {
            Files.createDirectories(fichier.getParent());
            Files.write(fichier, new byte[] {1});
        }
        var ancien = FileTime.from(debut.minus(Duration.ofDays(3)));
        Files.setLastModifiedTime(orphelinPublic, ancien);
        Files.setLastModifiedTime(orphelinPrive, ancien);

        nettoyage.executer(debut);

        assertThat(orphelinPublic).doesNotExist();
        assertThat(orphelinPrive).doesNotExist();
        assertThat(recent).as("un fichier récent peut être un envoi en cours").exists();
        assertThat(fichiersStockes()).containsAll(avant); // aucun fichier légitime n'a été touché
    }

    @Test
    void leBalayageNeToucheJamaisAuLogoDesParametres() throws Exception {
        var logo = MEDIAS.resolve("logo/0199aaaa-bbbb-7ccc-8ddd-0123456789ab.png");
        var autre = MEDIAS.resolve("divers/fichier.txt");
        for (var fichier : new java.nio.file.Path[] {logo, autre}) {
            Files.createDirectories(fichier.getParent());
            Files.write(fichier, new byte[] {1});
            Files.setLastModifiedTime(fichier, FileTime.from(debut.minus(Duration.ofDays(400))));
        }

        nettoyage.executer(debut);
        nettoyage.executer(debut.plus(Duration.ofDays(400)));

        assertThat(logo)
                .as("le logo de la SPEC 002 n'appartient pas à ce module")
                .exists();
        assertThat(autre).exists();
    }

    @Test
    void unEchecSurUnMediaNeBloquePasLesAutres() {
        var premier = photo();
        var second = photo();
        nettoyage.executer(debut);
        // On casse le premier : ses fichiers disparaissent déjà du disque, la suppression ne doit pas poser problème.
        fichiersStockes().stream()
                .filter(c -> c.contains(premier.toString()))
                .forEach(c -> chemin(c).toFile().delete());

        nettoyage.executer(debut.plus(Duration.ofDays(31)));

        assertThat(medias()).as("les deux médias sont traités").isZero();
        assertThat(fichiersStockes()).noneMatch(c -> c.contains(second.toString()));
    }

    @Test
    void unEchecDeSuppressionDeFichierEstRepris() throws Exception {
        org.junit.jupiter.api.Assumptions.assumeFalse(
                "root".equals(System.getProperty("user.name")), "root ignore les droits d'écriture des dossiers");
        photo();
        nettoyage.executer(debut); // le délai commence
        var dossiers = fichiersStockes().stream()
                .map(c -> chemin(c).getParent())
                .distinct()
                .toList();
        var lectureSeule = java.nio.file.attribute.PosixFilePermissions.fromString("r-xr-xr-x");
        var ecriture = java.nio.file.attribute.PosixFilePermissions.fromString("rwxr-xr-x");
        for (var dossier : dossiers) {
            Files.setPosixFilePermissions(dossier, lectureSeule); // la suppression des fichiers va échouer
        }
        try {
            nettoyage.executer(debut.plus(Duration.ofDays(31)));
        } finally {
            for (var dossier : dossiers) {
                Files.setPosixFilePermissions(dossier, ecriture);
            }
        }

        // La ligne est partie, les fichiers sont restés : le passage a continué sans erreur.
        assertThat(medias()).isZero();
        assertThat(fichiersStockes()).as("fichiers orphelins en attente").isNotEmpty();

        // La nuit suivante (dossiers de nouveau accessibles), le balayage des orphelins les supprime.
        nettoyage.executer(debut.plus(Duration.ofDays(33)));

        assertThat(fichiersStockes()).isEmpty();
    }
}
