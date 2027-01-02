package mr.cjd.site.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import mr.cjd.site.CjdApplication;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** SPEC 025 : chargement des données de démonstration au démarrage (US1, US3, cas limites). */
class DemoDataTests extends DemoTestSupport {

    private static final String SITE_ONLY = "--cjd.demo.locations=classpath:db/demo/site";

    @TempDir
    Path media;

    @Test
    @DisplayName("US1-1 : sur base vide, le contenu de la maquette est chargé, publié, en FR et en AR")
    void loadsMockupContentOnEmptyDatabase() throws Exception {
        var url = newDatabase();
        startDemo(url, media);

        assertThat(count(url, "SELECT count(*) FROM action WHERE status = 'PUBLISHED' AND title_ar IS NOT NULL"))
                .isEqualTo(8);
        // SPEC 006.2 : chaque action de démonstration a sa version publiée dans l'historique.
        assertThat(count(url, "SELECT count(*) FROM action_revision WHERE kind = 'PUBLISHED'"))
                .isEqualTo(8);
        assertThat(count(
                        url,
                        "SELECT count(*) FROM action a WHERE NOT EXISTS"
                                + " (SELECT 1 FROM action_revision r WHERE r.action_id = a.id)"))
                .isZero();
        assertThat(count(url, "SELECT count(*) FROM board_member WHERE role_ar IS NOT NULL"))
                .isEqualTo(6);
        assertThat(count(url, "SELECT count(*) FROM partner WHERE visible")).isEqualTo(3);
        assertThat(count(url, "SELECT count(*) FROM news WHERE status = 'PUBLISHED'"))
                .isEqualTo(3);
        assertThat(count(url, "SELECT count(*) FROM message WHERE name LIKE '[TEST]%'"))
                .isEqualTo(3);
        assertThat(count(url, "SELECT count(*) FROM member WHERE name LIKE '[DÉMO]%'"))
                .isEqualTo(3);
        // SPEC 022 : le barème de démonstration a ses quatre catégories, les paiements sont répartis par mois.
        assertThat(count(url, "SELECT count(*) FROM due_scale_amount")).isEqualTo(4);
        assertThat(count(url, "SELECT coalesce(sum(amount), 0) FROM due_payment_month"))
                .isEqualTo(2700);
        assertThat(count(url, "SELECT count(*) FROM hero WHERE status = 'PUBLISHED' AND title_ar IS NOT NULL"))
                .isEqualTo(1);
        assertThat(count(url, "SELECT count(*) FROM findings WHERE status = 'PUBLISHED' AND title_ar IS NOT NULL"))
                .isEqualTo(1);
        assertThat(count(url, "SELECT count(*) FROM about WHERE title_fr IS NOT NULL AND title_ar IS NOT NULL"))
                .isEqualTo(1);
        assertThat(count(url, "SELECT count(*) FROM audience WHERE title_ar IS NOT NULL"))
                .isEqualTo(4);
        assertThat(count(url, "SELECT count(*) FROM cash_transaction WHERE label LIKE '%[DÉMO]%'"))
                .isPositive();
        assertThat(count(url, "SELECT count(*) FROM transparency_report WHERE status = 'PUBLISHED'"))
                .isEqualTo(1);
        assertThat(count(url, "SELECT count(*) FROM setting WHERE key = 'logo' AND value IS NOT NULL"))
                .isEqualTo(1);
        // FR-004 : ce qui n'est pas dans la maquette reste vide ([À CONFIRMER]).
        assertThat(count(
                        url,
                        "SELECT count(*) FROM setting WHERE key IN ('donation_bankily', 'donation_masrvi',"
                                + " 'donation_beneficiary', 'messages_recipient_email') AND value IS NULL"))
                .isEqualTo(4);
        // Aucun compte administrateur créé (hypothèse « Compte administrateur »).
        assertThat(count(url, "SELECT count(*) FROM users WHERE role = 'ADMIN'"))
                .isZero();
    }

    @Test
    @DisplayName("US1-2 : un second démarrage n'ajoute rien")
    void secondStartupAddsNothing() throws Exception {
        var url = newDatabase();
        startDemo(url, media);
        var first = counts(url);
        long firstFiles = files(media);

        startDemo(url, media);

        assertThat(counts(url)).isEqualTo(first);
        assertThat(files(media)).isEqualTo(firstFiles);
    }

    @Test
    @DisplayName("US1-3 : une modification faite à la main est conservée au redémarrage")
    void manualEditSurvivesRestart() throws Exception {
        var url = newDatabase();
        startDemo(url, media);
        execute(url, "UPDATE action SET title_fr = 'Titre modifié à la main' WHERE title_fr = 'Recensement scolaire'");
        execute(url, "UPDATE setting SET value = 'Autre siège' WHERE key = 'headquarters_fr'");

        startDemo(url, media);

        assertThat(count(url, "SELECT count(*) FROM action WHERE title_fr = 'Titre modifié à la main'"))
                .isEqualTo(1);
        assertThat(count(url, "SELECT count(*) FROM action WHERE title_fr = 'Recensement scolaire'"))
                .isZero();
        assertThat(count(url, "SELECT count(*) FROM setting WHERE value = 'Autre siège'"))
                .isEqualTo(1);
    }

    @Test
    @DisplayName("US1-4 : après remise à zéro (base vidée), les données sont rechargées")
    void reloadsAfterDatabaseReset() throws Exception {
        var url = newDatabase();
        startDemo(url, media);
        var loaded = counts(url);
        execute(url, "DROP SCHEMA public CASCADE; CREATE SCHEMA public");

        startDemo(url, Files.createTempDirectory(media, "reset"));

        assertThat(counts(url)).isEqualTo(loaded);
    }

    @Test
    @DisplayName("US3-1 : chaque photo de démonstration a toutes ses versions sur disque et ses descriptions FR et AR")
    void everyDemoPhotoHasAllVariants() throws Exception {
        var url = newDatabase();
        startDemo(url, media);

        assertThat(count(url, "SELECT count(*) FROM media")).isEqualTo(21);
        assertThat(count(url, "SELECT count(*) FROM media WHERE alt_fr IS NULL OR alt_ar IS NULL"))
                .isZero();
        // Chaque version WebP a sa version JPEG ou PNG de même largeur, et toutes ont des dimensions renseignées.
        assertThat(count(
                        url,
                        "SELECT count(*) FROM media m WHERE jsonb_array_length(variants) < 2 OR EXISTS (SELECT 1 FROM"
                                + " jsonb_array_elements(variants) v WHERE (v->>'width')::int <= 0 OR (v->>'height')::int"
                                + " <= 0) OR EXISTS (SELECT 1 FROM jsonb_array_elements(variants) w WHERE w->>'format' ="
                                + " 'webp' AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(variants) f WHERE"
                                + " f->>'format' IN ('jpg', 'png') AND f->>'width' = w->>'width'))"))
                .isZero();
        var keys = new ArrayList<String>();
        try (var c = connect(url);
                var rs = c.createStatement()
                        .executeQuery("SELECT v->>'key' FROM media, jsonb_array_elements(variants) v")) {
            while (rs.next()) {
                keys.add(rs.getString(1));
            }
        }
        assertThat(keys)
                .isNotEmpty()
                .allSatisfy(key -> assertThat(media.resolve(key)).exists());
    }

    @Test
    @DisplayName("US3-2 : une photo supprimée à la main n'est pas recréée au redémarrage")
    void deletedPhotoNotRecreated() throws Exception {
        var url = newDatabase();
        startDemo(url, media);
        execute(
                url,
                "DELETE FROM partner WHERE name = 'UJDG';"
                        + " DELETE FROM media WHERE original_name = '4421a458514ffaa740793f8b2b78c5a6.png'");

        startDemo(url, media);

        assertThat(count(url, "SELECT count(*) FROM media")).isEqualTo(20);
        assertThat(count(url, "SELECT count(*) FROM partner")).isEqualTo(2);
    }

    @Test
    @DisplayName("FR-007 : un portrait saisi sans description française n'empêche pas le redémarrage")
    void incompleteManualEntryDoesNotBlockRestart() throws Exception {
        var url = newDatabase();
        startDemo(url, media);
        execute(url, "UPDATE media SET alt_fr = NULL WHERE id IN (SELECT portrait_id FROM board_member)");
        var before = counts(url);

        startDemo(url, media);

        assertThat(counts(url)).isEqualTo(before);
        assertThat(count(url, "SELECT count(*) FROM media WHERE alt_fr IS NULL"))
                .isPositive();
    }

    @Test
    @DisplayName("FR-009 : au premier chargement, un lot sans description de photo annule tout et nomme la photo")
    void invalidFirstLoadRollsBackAndNamesData() throws Exception {
        var url = newDatabase();

        assertThatThrownBy(
                        () -> startDemo(url, media, "--cjd.demo.locations=classpath:db/demo,classpath:db/demo-invalid"))
                .hasStackTraceContaining("photo publiée sans description française")
                .hasStackTraceContaining("(PORTRAIT)");

        assertThat(count(url, "SELECT count(*) FROM media")).isZero();
        assertThat(count(url, "SELECT count(*) FROM board_member")).isZero();
        // Sans historique, le démarrage suivant est encore un premier chargement.
        assertThat(tableExists(url, "flyway_demo_history")).isFalse();
        assertThat(files(media)).isZero();
    }

    @Test
    @DisplayName("FR-010 : un lot en échec annule tout le chargement, sans fichier restant, et nomme la donnée")
    void failingBatchRollsBackAndNamesData() throws Exception {
        var url = newDatabase();

        assertThatThrownBy(
                        () -> startDemo(url, media, "--cjd.demo.locations=classpath:db/demo,classpath:db/demo-broken"))
                .hasStackTraceContaining("Démonstration : échec du chargement")
                .hasStackTraceContaining("V900_1__broken_action.sql")
                .hasStackTraceContaining("action_published_complete");

        assertThat(count(url, "SELECT count(*) FROM media")).isZero();
        assertThat(count(url, "SELECT count(*) FROM action")).isZero();
        assertThat(count(url, "SELECT count(*) FROM users")).isZero();
        assertThat(files(media)).isZero();
    }

    @Test
    @DisplayName(
            "Cas limite : un lot ajouté plus tard s'applique seul ; un lot déjà appliqué puis modifié arrête le démarrage")
    void addedBatchAppliesAloneAndModifiedBatchStopsStartup() throws Exception {
        var url = newDatabase();
        startDemo(url, media);
        long messages = count(url, "SELECT count(*) FROM message");

        startDemo(url, media, "--cjd.demo.locations=classpath:db/demo,classpath:db/demo-extra");
        assertThat(count(url, "SELECT count(*) FROM message")).isEqualTo(messages + 1);

        assertThatThrownBy(() -> startDemo(
                        url, media, "--cjd.demo.locations=classpath:db/demo,classpath:db/demo-extra-modified"))
                .hasStackTraceContaining("un lot déjà appliqué a été modifié");
    }

    @Test
    @DisplayName("R-06 : la commande « migrate » n'applique pas la démonstration")
    void migrateCommandSkipsDemo() throws Exception {
        var url = newDatabase();
        int code = CjdApplication.runCommand(new String[] {
            "migrate",
            "--spring.datasource.url=" + url,
            "--spring.datasource.username=" + postgres.getUsername(),
            "--spring.datasource.password=" + postgres.getPassword(),
            "--cjd.demo.mode=true",
            "--cjd.media.root=" + media
        });

        assertThat(code).isZero();
        assertThat(tableExists(url, "flyway_demo_history")).isFalse();
        assertThat(count(url, "SELECT count(*) FROM action")).isZero();
    }

    @Test
    @DisplayName("Hypothèse : une base déjà remplie sans historique de démonstration est refusée (pas de doublon)")
    void refusesFilledDatabaseWithoutDemoHistory() throws Exception {
        var url = newDatabase();
        start(url, media);
        execute(
                url,
                "INSERT INTO news (id, slug, status, created_at)"
                        + " VALUES ('01a27292-0000-7000-8000-0000000f0001', 'actualite-reelle', 'DRAFT', now())");

        assertThatThrownBy(() -> startDemo(url, media)).hasStackTraceContaining("Remettez-la à zéro");
        assertThat(count(url, "SELECT count(*) FROM action")).isZero();
    }

    @Test
    @DisplayName("SPEC 038, FR-018 : les lots du site seuls ne chargent ni membre, ni caisse, ni rapport")
    void siteBatchesAloneLeaveRegistryAndCashEmpty() throws Exception {
        var url = newDatabase();
        startDemo(url, media, SITE_ONLY);

        assertThat(count(url, "SELECT count(*) FROM action")).isPositive();
        assertThat(count(url, "SELECT count(*) FROM media")).isEqualTo(21);
        for (var table : new String[] {
            "member", "due_scale", "cash_account", "cash_transaction", "grant_funding", "transparency_report"
        }) {
            assertThat(count(url, "SELECT count(*) FROM " + table)).as(table).isZero();
        }
    }

    @Test
    @DisplayName("SPEC 038, R-06 : une base chargée avant la séparation des lots reste valide, sans rien rejouer")
    void databaseLoadedBeforeSplitStaysValid() throws Exception {
        var url = newDatabase();
        startDemo(url, media);
        // Chemins d'avant : les lots étaient à la racine de db/demo.
        execute(url, "UPDATE flyway_demo_history SET script = regexp_replace(script, '^(site|club)/', '')");
        var before = counts(url);

        startDemo(url, media);

        assertThat(counts(url)).isEqualTo(before);
    }

    @Test
    @DisplayName("SPEC 038, R-06 : un emplacement inconnu de la version N-1 n'empêche pas son démarrage")
    void unknownLocationDoesNotBlockRollback() throws Exception {
        var url = newDatabase();
        startDemo(url, media, SITE_ONLY);
        var before = counts(url);

        startDemo(url, media, "--cjd.demo.locations=classpath:db/demo/unknown");

        assertThat(counts(url)).isEqualTo(before);
    }
}
