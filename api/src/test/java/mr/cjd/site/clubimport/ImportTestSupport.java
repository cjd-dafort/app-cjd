package mr.cjd.site.clubimport;

import java.nio.file.Path;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import mr.cjd.site.CjdApplication;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Appui des tests de la commande : lancée comme sur le serveur, même point d'entrée que {@code main}. Une base par test,
 * dans un PostgreSQL partagé par la JVM.
 */
abstract class ImportTestSupport {

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");
    static final String ADMIN = "admin-reprise@exemple.test";

    private static final AtomicInteger NEXT = new AtomicInteger();

    static {
        POSTGRES.start();
    }

    static String newDatabase() throws SQLException {
        var name = "reprise_" + NEXT.incrementAndGet();
        execute(POSTGRES.getJdbcUrl(), "CREATE DATABASE " + name);
        return POSTGRES.getJdbcUrl().replaceFirst("/[^/?]+(\\?|$)", "/" + name + "$1");
    }

    /** Base migrée, avec un administrateur actif. */
    static String readyDatabase() throws SQLException {
        var url = newDatabase();
        command(url, "create-admin", ADMIN);
        return url;
    }

    static int command(String url, String... command) {
        List<String> args = new ArrayList<>(List.of(command));
        // Obligatoire sous le profil staging (SPEC 004).
        args.add("--cjd.preview.secret=cle-de-test-de-plus-de-trente-deux-octets");
        args.add("--spring.datasource.url=" + url);
        args.add("--spring.datasource.username=" + POSTGRES.getUsername());
        args.add("--spring.datasource.password=" + POSTGRES.getPassword());
        return CjdApplication.runCommand(args.toArray(String[]::new));
    }

    static int importData(String url, Path folder, String... more) {
        List<String> args = new ArrayList<>(List.of(
                "import-club-data", folder.toString(), "--author=" + ADMIN, "--spring.profiles.active=staging"));
        args.addAll(List.of(more));
        return command(url, args.toArray(String[]::new));
    }

    static void execute(String url, String sql) throws SQLException {
        try (var c = DriverManager.getConnection(url, POSTGRES.getUsername(), POSTGRES.getPassword())) {
            c.createStatement().execute(sql);
        }
    }

    /** Première colonne de chaque ligne, en texte. */
    static List<String> query(String url, String sql) throws SQLException {
        try (var c = DriverManager.getConnection(url, POSTGRES.getUsername(), POSTGRES.getPassword());
                var rs = c.createStatement().executeQuery(sql)) {
            var values = new ArrayList<String>();
            while (rs.next()) {
                values.add(rs.getString(1));
            }
            return values;
        }
    }

    static long number(String url, String sql) throws SQLException {
        return Long.parseLong(query(url, sql).getFirst());
    }

    /** Lignes de toutes les tables qu'un chargement peut remplir, journal compris. */
    static String contents(String url) throws SQLException {
        var counts = new StringBuilder();
        for (var table : List.of(
                "member",
                "due",
                "due_scale",
                "due_payment",
                "cash_account",
                "cash_transaction",
                "club_data_import",
                "audit_log")) {
            counts.append(table)
                    .append('=')
                    .append(number(url, "select count(*) from " + table))
                    .append(' ');
        }
        return counts.toString().strip();
    }

    static final String EMPTY = "member=0 due=0 due_scale=0 due_payment=0 cash_account=0 cash_transaction=0"
            + " club_data_import=0 audit_log=0";
}
