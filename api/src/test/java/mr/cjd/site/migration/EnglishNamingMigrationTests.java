package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * V004.1 (ADR-0008) sur une base déjà remplie au niveau V004 : le schéma, les valeurs d'énumération, les clés de
 * paramètres, les actions du journal et les clés JSON stockées passent en anglais sans perdre de donnée.
 */
class EnglishNamingMigrationTests {

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");

    static {
        POSTGRES.start();
    }

    private static Flyway flyway(String target) {
        return Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .target(target)
                .load();
    }

    @Test
    void renamesSchemaAndMigratesDataWithoutLoss() {
        var dataSource =
                new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        var jdbc = new JdbcTemplate(dataSource);
        flyway("4").migrate();

        // Données au format d'avant le renommage.
        jdbc.update(
                "insert into utilisateur (id, email, nom, role, statut, created_at, updated_at) values"
                        + " ('00000000-0000-7000-8000-000000000001', 'admin@exemple.test', 'Admin', 'ADMIN', 'ACTIF', now(), now()),"
                        + " ('00000000-0000-7000-8000-000000000002', 'ed@exemple.test', 'Éd', 'EDITEUR', 'INVITE', now(), now())");
        jdbc.update(
                "insert into jeton_connexion (id, utilisateur_id, jeton_hash, type, expire_le, created_at) values"
                        + " ('00000000-0000-7000-8000-0000000000a1', '00000000-0000-7000-8000-000000000002', 'h1', 'REINITIALISATION', now(), now())");
        jdbc.update("insert into journal (utilisateur_id, action, type_contenu, contenu_id, libelle, cree_le) values"
                + " ('00000000-0000-7000-8000-000000000001', 'CHANGEMENT_ROLE', 'UTILISATEUR', 'x', 'Rôle changé', now()),"
                + " (null, 'PARAMETRE_MODIFIE', 'parametre', 'tel_principal', 'Champ modifié', now()),"
                + " (null, 'media.envoye', 'MEDIA', 'm', 'Envoi', now())");
        jdbc.update("update parametre set valeur = '22334455' where cle = 'don_bankily'");
        jdbc.update(
                "insert into media (id, nom_origine, type_mime, emplacement, largeur, hauteur, poids, cle_original, recadrage,"
                        + " variantes, televerse_par, created_at, updated_at, updated_by) values"
                        + " ('00000000-0000-7000-8000-0000000000b1', 'photo.jpg', 'image/jpeg', 'ACCROCHE', 4000, 3000, 1000,"
                        + " 'prive/2026/10/x.jpg', '{\"x\":1,\"y\":2,\"l\":300,\"h\":200}',"
                        + " '[{\"largeur\":960,\"hauteur\":640,\"format\":\"webp\",\"cle\":\"2026/10/x-r1-960.webp\",\"poids\":70000}]',"
                        + " '00000000-0000-7000-8000-000000000001', now(), now(), '00000000-0000-7000-8000-000000000001')");
        jdbc.update(
                "update accroche set statut = 'PUBLIE_MODIFIE', brouillon = ?::jsonb where id = 1",
                "{\"titre\":{\"fr\":\"Titre\"},\"motValeur\":{\"fr\":\"mot\"},\"bouton1\":{\"fr\":\"B1\"},\"photoId\":null}");

        // Jusqu'à V015 : V016 (SPEC 003.1) remet à NULL le recadrage d'une accroche, vérifié par MigrationV016Tests.
        flyway("15").migrate();

        // Schéma et valeurs.
        assertThat(jdbc.queryForList("select name, role, status from users order by name"))
                .containsExactly(
                        Map.of("name", "Admin", "role", "ADMIN", "status", "ACTIVE"),
                        Map.of("name", "Éd", "role", "EDITOR", "status", "INVITED"));
        assertThat(jdbc.queryForObject("select type from login_token", String.class))
                .isEqualTo("PASSWORD_RESET");
        assertThat(jdbc.queryForList("select action, content_type, content_id from audit_log order by id"))
                .containsExactly(
                        Map.of("action", "ROLE_CHANGED", "content_type", "USER", "content_id", "x"),
                        Map.of("action", "SETTING_UPDATED", "content_type", "setting", "content_id", "main_phone"),
                        Map.of("action", "media.uploaded", "content_type", "MEDIA", "content_id", "m"));
        assertThat(jdbc.queryForObject("select value from setting where key = 'donation_bankily'", String.class))
                .isEqualTo("22334455");
        assertThat(jdbc.queryForObject("select count(*) from setting", Integer.class))
                .isEqualTo(17);
        assertThat(jdbc.queryForList("select distinct group_name from setting order by 1", String.class))
                .containsExactly("ASSOCIATION", "CONTACT", "DONATIONS", "SOCIAL");

        // Médias : colonne, clé privée, JSON stockés.
        var media = jdbc.queryForMap(
                "select slot, original_key, crop::text as crop, variants::text as variants from media");
        assertThat(media.get("slot")).isEqualTo("HERO");
        assertThat(media.get("original_key")).isEqualTo("private/2026/10/x.jpg");
        assertThat((String) media.get("crop")).contains("\"w\": 300").doesNotContain("\"l\"");
        assertThat((String) media.get("variants"))
                .contains("\"width\": 960", "\"key\": \"2026/10/x-r1-960.webp\"", "\"weight\": 70000");

        // Accroche : statut et brouillon.
        assertThat(jdbc.queryForObject("select status from hero", String.class)).isEqualTo("PUBLISHED_MODIFIED");
        var draft = jdbc.queryForObject("select draft::text from hero", String.class);
        assertThat(draft)
                .contains("\"title\"", "\"highlightedWord\"", "\"button1\"")
                .doesNotContain("titre", "motValeur");

        // Contraintes recréées : les anciennes valeurs sont refusées, les nouvelles acceptées.
        assertThat(rejected(jdbc, "update users set role = 'EDITEUR' where name = 'Admin'"))
                .isTrue();
        assertThat(rejected(jdbc, "update hero set status = 'PUBLIE' where id = 1"))
                .isTrue();
        assertThat(rejected(jdbc, "update media set slot = 'ACCROCHE'")).isTrue();

        // Plus aucun objet portant un nom français.
        List<String> names = jdbc.queryForList(
                "select conname from pg_constraint where connamespace = 'public'::regnamespace and contype in ('p','u','f','c')"
                        + " union select indexname from pg_indexes where schemaname = 'public'",
                String.class);
        assertThat(names)
                .noneMatch(n -> n.matches(
                        ".*(utilisateur|jeton|journal|parametre|accroche|modifie|publie|televerse|cree_le).*"));
    }

    private static boolean rejected(JdbcTemplate jdbc, String sql) {
        try {
            jdbc.update(sql);
            return false;
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            return true;
        }
    }
}
