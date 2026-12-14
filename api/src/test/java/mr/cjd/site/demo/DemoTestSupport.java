package mr.cjd.site.demo;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import mr.cjd.site.CjdApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Appui des tests de la SPEC 025 : chaque test démarre l'application (sans serveur web) une ou plusieurs fois sur sa
 * propre base, créée dans un PostgreSQL 18 partagé, et un dossier de médias temporaire.
 */
@Testcontainers
abstract class DemoTestSupport {

    @Container
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:18");

    private static final AtomicInteger NEXT = new AtomicInteger();

    /** Tables comptées pour vérifier l'absence de doublon (SC-003). */
    static final List<String> COUNTED = List.of(
            "action",
            "action_result",
            "board_member",
            "partner",
            "media",
            "news",
            "message",
            "member",
            "cash_account",
            "cash_transaction",
            "grant_funding",
            "transparency_report",
            "users");

    /** Une base vide de plus dans le conteneur ; renvoie son URL JDBC. */
    static String newDatabase() throws SQLException {
        var name = "demo_" + NEXT.incrementAndGet();
        try (var c =
                DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())) {
            c.createStatement().execute("CREATE DATABASE " + name);
        }
        return postgres.getJdbcUrl().replaceFirst("/[^/?]+(\\?|$)", "/" + name + "$1");
    }

    /** Démarre puis arrête l'application sur cette base ; lève l'erreur de démarrage s'il y en a une. */
    static void start(String url, Path media, String... extra) {
        var args = new ArrayList<>(List.of(
                "--spring.datasource.url=" + url,
                "--spring.datasource.username=" + postgres.getUsername(),
                "--spring.datasource.password=" + postgres.getPassword(),
                "--server.port=0",
                "--server.address=127.0.0.1",
                "--cjd.scheduling.enabled=false",
                "--cjd.media.root=" + media));
        args.addAll(List.of(extra));
        new SpringApplicationBuilder(CjdApplication.class)
                .run(args.toArray(String[]::new))
                .close();
    }

    static void startDemo(String url, Path media, String... extra) {
        var args = new ArrayList<>(List.of("--cjd.demo.mode=true"));
        args.addAll(List.of(extra));
        start(url, media, args.toArray(String[]::new));
    }

    static Connection connect(String url) throws SQLException {
        return DriverManager.getConnection(url, postgres.getUsername(), postgres.getPassword());
    }

    static long count(String url, String sql) throws SQLException {
        try (var c = connect(url);
                var rs = c.createStatement().executeQuery(sql)) {
            rs.next();
            return rs.getLong(1);
        }
    }

    static void execute(String url, String sql) throws SQLException {
        try (var c = connect(url)) {
            c.createStatement().execute(sql);
        }
    }

    static boolean tableExists(String url, String table) throws SQLException {
        return count(url, "SELECT count(*) FROM pg_tables WHERE tablename = '" + table + "'") > 0;
    }

    static Map<String, Long> counts(String url) throws SQLException {
        var result = new LinkedHashMap<String, Long>();
        for (var table : COUNTED) {
            result.put(table, count(url, "SELECT count(*) FROM " + table));
        }
        return result;
    }

    static long files(Path media) throws Exception {
        if (!Files.exists(media)) {
            return 0;
        }
        try (var walk = Files.walk(media)) {
            return walk.filter(Files::isRegularFile).count();
        }
    }
}
