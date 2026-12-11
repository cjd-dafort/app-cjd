package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** SPEC 015, T004 : V015 appliquée après V013/V014, contraintes de forme actives (data-model.md). */
class MigrationV015Tests extends AuthIntegrationTest {

    private UUID admin() {
        return createUser("v015@cjd.test", "ADMIN", "ACTIVE");
    }

    private void grant(UUID author, long amount, String start, String end) {
        jdbc.update(
                "insert into grant_funding (id, funder, title, granted_amount, start_date, end_date, status,"
                        + " created_by, created_at) values (?, 'Fondation', 'Soutien scolaire', ?, ?::date, ?::date,"
                        + " 'ONGOING', ?, now())",
                UUID.randomUUID(),
                amount,
                start,
                end,
                author);
    }

    @Test
    void migrationIsAppliedWithItsTables() {
        assertThat(jdbc.queryForObject(
                        "select count(*) from flyway_schema_history where version = '015' and success", Integer.class))
                .isEqualTo(1);
        for (var table : new String[] {
            "grant_funding", "transaction_allocation", "transaction_allocation_history", "transparency_report"
        }) {
            assertThat(jdbc.queryForObject("select count(*) from " + table, Integer.class))
                    .isZero();
        }
        assertThat(jdbc.queryForObject(
                        "select count(*) from pg_indexes where indexname = 'cash_transaction_report'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void grantShapeIsEnforced() {
        var author = admin();
        grant(author, 1, "2026-09-01", "2026-09-01");
        assertThatThrownBy(() -> grant(author, 0, "2026-09-01", "2027-08-31"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> grant(author, 100, "2027-09-01", "2026-09-01"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void emptyAllocationIsRefused() {
        var author = admin();
        var account = UUID.randomUUID();
        jdbc.update(
                "insert into cash_account (id, name, type, opening_balance, active, created_at, created_by, version)"
                        + " values (?, 'Caisse V015', 'CASH', 0, true, now(), ?, 0)",
                account,
                author);
        var transaction = UUID.randomUUID();
        jdbc.update(
                "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id, label,"
                        + " status, created_by, created_at) values (?, 'INCOME', current_date, 10, ?,"
                        + " '00000000-0000-7013-8000-000000000001'::uuid, 'Don', 'VALIDATED', ?, now())",
                transaction,
                account,
                author);
        assertThatThrownBy(() -> jdbc.update(
                        "insert into transaction_allocation (transaction_id, updated_by, updated_at) values (?, ?, now())",
                        transaction,
                        author))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void publishedCopyMatchesStatus() {
        assertThatThrownBy(() -> jdbc.update(
                        "insert into transparency_report (id, fiscal_year, draft, published, status)"
                                + " values (?, 2026, '{}'::jsonb, '{}'::jsonb, 'DRAFT')",
                        UUID.randomUUID()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(
                        "insert into transparency_report (id, fiscal_year, draft, status)"
                                + " values (?, 2026, '{}'::jsonb, 'PUBLISHED')",
                        UUID.randomUUID()))
                .isInstanceOf(DataIntegrityViolationException.class);
        jdbc.update(
                "insert into transparency_report (id, fiscal_year, draft, status) values (?, 2026, '{}'::jsonb, 'DRAFT')",
                UUID.randomUUID());
        assertThatThrownBy(() -> jdbc.update(
                        "insert into transparency_report (id, fiscal_year, draft, status)"
                                + " values (?, 2026, '{}'::jsonb, 'DRAFT')",
                        UUID.randomUUID()))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
