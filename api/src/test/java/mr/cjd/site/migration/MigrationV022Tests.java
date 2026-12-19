package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.Map;
import mr.cjd.site.cashbook.api.FiscalYear;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * V022 (SPEC 022) sur une base remplie au niveau V021_1 : montants copiés dans les quatre catégories, paiements répartis
 * par mois au prix d'origine (figé), encaissé par exercice identique avant et après, mensualité particulière à 0 reprise
 * en exemption, paiement sans prix laissé non imputé, paiement écrit par l'API N-1 après la migration.
 */
class MigrationV022Tests {

    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");
    static final String USER = "00000000-0000-7000-8000-000000000001";
    static final String ACCOUNT = "00000000-0000-7000-8000-0000000000a1";
    static final String DUE_CATEGORY = "00000000-0000-7013-8000-000000000002";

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

    private final JdbcTemplate jdbc = new JdbcTemplate(
            new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()));

    private static String id(int n) {
        return String.format("00000000-0000-7000-8000-%012d", n);
    }

    private void member(int n, String category, String joined) {
        jdbc.update(
                "insert into member (id, name, phone, joined_on, status, search_key, created_by, created_at, updated_at,"
                        + " category) values (?::uuid, ?, ?, ?::date, 'ACTIVE', ?, ?::uuid, now(), now(), ?)",
                id(n),
                "Membre " + n,
                "2000000" + n,
                joined,
                "membre " + n,
                USER,
                category);
    }

    private String due(int n, int memberNumber, int year, Long custom) {
        jdbc.update(
                "insert into due (id, member_id, fiscal_year, custom_amount, custom_reason) values"
                        + " (?::uuid, ?::uuid, ?, ?, ?)",
                id(n),
                id(memberNumber),
                year,
                custom,
                custom == null ? null : "Décision du bureau");
        return id(n);
    }

    private void payment(int n, String dueId, long amount, String paidOn, String status) {
        var transaction = id(5000 + n);
        jdbc.update(
                "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id, label,"
                        + " status, created_by, created_at, cancelled_by, cancelled_at, cancel_reason)"
                        + " values (?::uuid, 'INCOME', ?::date, ?, ?::uuid, ?::uuid, 'Cotisation', ?, ?::uuid, now(),"
                        + " ?::uuid, case when ? = 'CANCELLED' then now() end,"
                        + " case when ? = 'CANCELLED' then 'Erreur' end)",
                transaction,
                paidOn,
                amount,
                ACCOUNT,
                DUE_CATEGORY,
                status,
                USER,
                "CANCELLED".equals(status) ? USER : null,
                status,
                status);
        jdbc.update(
                "insert into due_payment (id, due_id, cash_transaction_id, amount, paid_on, recorded_by, recorded_at)"
                        + " values (?::uuid, ?::uuid, ?::uuid, ?, ?::date, ?::uuid, now())",
                id(n),
                dueId,
                transaction,
                amount,
                paidOn,
                USER);
    }

    private Map<Integer, Long> parts(int payment) {
        var rows = jdbc.queryForList(
                "select month, amount from due_payment_month where payment_id = ?::uuid order by month", id(payment));
        var result = new java.util.TreeMap<Integer, Long>();
        rows.forEach(r -> result.put(((Number) r.get("month")).intValue(), ((Number) r.get("amount")).longValue()));
        return result;
    }

    @Test
    void amountsPaymentsAndExemptionsAreCarriedOver() {
        int current = FiscalYear.of(LocalDate.now()).start();
        flyway("21.1").migrate();
        jdbc.update(
                "insert into users (id, email, name, role, status, created_at, updated_at) values"
                        + " (?::uuid, 'a@cjd.local', 'A', 'ADMIN', 'ACTIVE', now(), now())",
                USER);
        jdbc.update(
                "insert into cash_account (id, name, type, opening_balance, created_by, created_at) values"
                        + " (?::uuid, 'Espèces', 'CASH', 0, ?::uuid, now())",
                ACCOUNT,
                USER);
        jdbc.update(
                "insert into due_scale (fiscal_year, amount, grace_days, updated_by, updated_at) values"
                        + " (2025, 500, 30, ?::uuid, now()), (?, 600, 30, ?::uuid, now())",
                USER,
                current,
                USER);
        member(1, "STUDENT", "2025-01-01"); // deux paiements qui se chevauchent
        member(2, null, "2025-01-01"); // paiement annulé, puis paiement valide ; sans catégorie
        member(3, "BOARD", "2025-01-01"); // mensualité particulière à 0
        member(4, "ACTIVE_MEMBER", "2025-01-01"); // mensualité particulière 300
        member(5, "SUPPORTER", "2025-01-01"); // exercice sans barème
        member(6, "STUDENT", "2025-01-01"); // excédent au-delà d'août
        member(7, "STUDENT", "2025-11-10"); // adhésion en cours d'exercice
        var d1 = due(101, 1, 2025, null);
        var d2 = due(102, 2, 2025, null);
        var d3past = due(103, 3, 2025, 0L);
        var d3now = due(113, 3, current, 0L);
        var d4 = due(104, 4, 2025, 300L);
        var d5 = due(105, 5, 2023, null);
        var d6 = due(106, 6, 2025, null);
        var d7 = due(107, 7, 2025, null);
        payment(1, d1, 700, "2025-10-05", "VALIDATED");
        payment(2, d1, 500, "2025-11-05", "VALIDATED");
        payment(3, d2, 500, "2025-10-05", "CANCELLED");
        payment(4, d2, 500, "2025-10-06", "VALIDATED");
        payment(5, d3past, 100, "2025-10-06", "VALIDATED");
        payment(6, d4, 650, "2025-10-06", "VALIDATED");
        payment(7, d5, 400, "2024-01-06", "VALIDATED");
        payment(8, d6, 7000, "2025-10-06", "VALIDATED");
        payment(9, d7, 500, "2025-11-12", "VALIDATED");
        var collectedBefore = jdbc.queryForObject(
                "select coalesce(sum(p.amount), 0) from due_payment p join due d on d.id = p.due_id"
                        + " join cash_transaction t on t.id = p.cash_transaction_id"
                        + " where d.fiscal_year = 2025 and t.status <> 'CANCELLED'",
                Long.class);

        flyway("22").migrate();

        assertThat(jdbc.queryForList(
                        "select category || ':' || amount from due_scale_amount where fiscal_year = 2025 order by 1",
                        String.class))
                .containsExactly("ACTIVE_MEMBER:500", "BOARD:500", "STUDENT:500", "SUPPORTER:500");
        assertThat(parts(1)).containsExactly(Map.entry(0, 500L), Map.entry(1, 200L));
        assertThat(parts(2)).containsExactly(Map.entry(1, 300L), Map.entry(2, 200L));
        assertThat(parts(3)).isEmpty();
        assertThat(parts(4)).containsExactly(Map.entry(0, 500L));
        assertThat(parts(5)).isEmpty();
        assertThat(parts(6)).containsExactly(Map.entry(0, 300L), Map.entry(1, 300L), Map.entry(2, 50L));
        assertThat(parts(7)).isEmpty();
        assertThat(parts(8)).hasSize(12).containsEntry(0, 500L).containsEntry(11, 500L);
        assertThat(parts(9)).containsExactly(Map.entry(2, 500L));
        assertThat(jdbc.queryForObject(
                        "select coalesce(sum(m.amount), 0) from due_payment_month m"
                                + " join due_payment p on p.id = m.payment_id join due d on d.id = p.due_id"
                                + " where d.fiscal_year = 2025",
                        Long.class))
                .isEqualTo(collectedBefore - 100 - 1000);
        assertThat(jdbc.queryForObject("select count(*) from due_month where due_id = ?::uuid", Long.class, d1))
                .isEqualTo(3L);
        assertThat(jdbc.queryForObject(
                        "select origin || ':' || amount from due_month where due_id = ?::uuid and month = 0",
                        String.class,
                        d4))
                .isEqualTo("CUSTOM:300");
        assertThat(jdbc.queryForObject(
                        "select origin || ':' || amount || ':' || category from due_month"
                                + " where due_id = ?::uuid and month = 0",
                        String.class,
                        d1))
                .isEqualTo("SCALE:500:STUDENT");
        assertThat(jdbc.queryForObject(
                        "select count(*) from due_month where due_id in (?::uuid, ?::uuid) and origin = 'EXEMPT'",
                        Long.class,
                        d3past,
                        d3now))
                .isEqualTo(24L);
        assertThat(jdbc.queryForObject(
                        "select exempt_since || ' ' || exempt_reason from member where id = ?::uuid",
                        String.class,
                        id(3)))
                .isEqualTo(current + "-09-01 Décision du bureau");
        assertThat(jdbc.queryForList("select id from member where exempt_since is not null"))
                .hasSize(1);
        assertThat(jdbc.queryForObject("select count(*) from due_month where due_id = ?::uuid", Long.class, d2))
                .isEqualTo(1L);
        assertThat(jdbc.queryForObject("select count(*) from due_month where due_id = ?::uuid", Long.class, d5))
                .isZero();
        assertThat(jdbc.queryForList("select distinct preferred_language from member", String.class))
                .containsExactly("FR");
        assertThat(jdbc.queryForObject("select count(*) from due_receipt", Long.class))
                .isZero();

        // Paiement écrit par l'API N-1 après la migration : sans parts, aucune contrainte ne le refuse.
        payment(10, d1, 500, "2026-01-05", "VALIDATED");
        assertThat(parts(10)).isEmpty();
        assertThat(jdbc.queryForObject("select count(*) from due_payment", Long.class))
                .isEqualTo(10L);

        // V022_1 : motifs effacés pour un membre anonymisé seulement ; une cotisation emporte ses mois figés.
        jdbc.update("update member set anonymized_at = now(), phone = null where id = ?::uuid", id(3));
        flyway("22.1").migrate();
        assertThat(jdbc.queryForObject("select exempt_reason from member where id = ?::uuid", String.class, id(3)))
                .isEqualTo("Motif effacé");
        assertThat(jdbc.queryForList("select custom_reason from due where member_id = ?::uuid", String.class, id(3)))
                .containsOnly("Motif effacé");
        assertThat(jdbc.queryForObject(
                        "select count(*) from due where custom_reason = 'Décision du bureau'", Long.class))
                .isEqualTo(1L);
        jdbc.update("delete from due where id = ?::uuid", d3now);
        assertThat(jdbc.queryForObject("select count(*) from due_month where due_id = ?::uuid", Long.class, d3now))
                .isZero();
    }
}
