package mr.cjd.site.demo;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** SPEC 025, US2-1 et US2-3 (FR-006, SC-004) : la démonstration ne laisse aucune trace hors de son mode. */
class DemoHistoryTests extends DemoTestSupport {

    @TempDir
    Path media;

    @Test
    @DisplayName("US2-1 : sans mode démonstration (défaut), aucune donnée ni historique de démonstration")
    void noDemoTableWithoutDemoMode() throws Exception {
        var url = newDatabase();
        start(url, media);

        assertThat(tableExists(url, "flyway_demo_history")).isFalse();
        assertThat(count(url, "SELECT count(*) FROM action")).isZero();
        assertThat(count(url, "SELECT count(*) FROM media")).isZero();
        assertThat(count(url, "SELECT count(*) FROM users")).isZero();
    }

    @Test
    @DisplayName(
            "SC-004 : la configuration de production (profil prod) démarre sur base vide sans aucune donnée de démonstration")
    void productionConfigurationLoadsNoDemo() throws Exception {
        var url = newDatabase();
        start(url, media, "--spring.profiles.active=prod", "--cjd.preview.secret=" + "x".repeat(64));

        assertThat(tableExists(url, "flyway_demo_history")).isFalse();
        assertThat(count(url, "SELECT count(*) FROM action")).isZero();
        assertThat(count(url, "SELECT count(*) FROM media")).isZero();
        assertThat(count(url, "SELECT count(*) FROM users")).isZero();
    }

    @Test
    @DisplayName("US2-3 : l'historique des migrations de structure est le même avec et sans démonstration")
    void schemaHistoryIdenticalWithDemo() throws Exception {
        var plain = newDatabase();
        var demo = newDatabase();
        start(plain, media);
        startDemo(demo, media.resolve("demo"));

        assertThat(schemaHistory(demo)).isEqualTo(schemaHistory(plain)).isNotEmpty();
        assertThat(tableExists(demo, "flyway_demo_history")).isTrue();
    }

    private static List<String> schemaHistory(String url) throws Exception {
        var rows = new ArrayList<String>();
        try (var c = connect(url);
                var rs = c.createStatement()
                        .executeQuery("SELECT version || ':' || checksum FROM flyway_schema_history ORDER BY version"
                                + " NULLS FIRST")) {
            while (rs.next()) {
                rows.add(rs.getString(1));
            }
        }
        return rows;
    }
}
