package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** SPEC 014, T003 : contraintes de forme de V014 (data-model.md). */
class MigrationV014Tests extends AuthIntegrationTest {

    private static final String DUE_CATEGORY = "00000000-0000-7013-8000-000000000002";

    private UUID member(UUID author, String status, String leftAt, String phone, String anonymizedAt) {
        var id = UUID.randomUUID();
        jdbc.update(
                "insert into member (id, name, phone, joined_on, status, left_at, anonymized_at, search_key,"
                        + " created_by, created_at, updated_at) values (?, 'Aminetou', ?, current_date, ?, ?::date,"
                        + " ?::timestamptz, 'aminetou', ?, now(), now())",
                id,
                phone,
                status,
                leftAt,
                anonymizedAt,
                author);
        return id;
    }

    private UUID due(UUID member, int year, Long custom, String reason) {
        var id = UUID.randomUUID();
        jdbc.update(
                "insert into due (id, member_id, fiscal_year, custom_amount, custom_reason) values (?, ?, ?, ?, ?)",
                id,
                member,
                year,
                custom,
                reason);
        return id;
    }

    private UUID cashIncome(UUID author) {
        var account = UUID.randomUUID();
        jdbc.update(
                "insert into cash_account (id, name, type, opening_balance, active, created_at, created_by, version)"
                        + " values (?, ?, 'CASH', 0, true, now(), ?, 0)",
                account,
                "Caisse V014 " + account,
                author);
        var transaction = UUID.randomUUID();
        jdbc.update(
                "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id, label,"
                        + " status, created_by, created_at) values (?, 'INCOME', current_date, 10, ?, '"
                        + DUE_CATEGORY + "'::uuid, 'Cotisation', 'VALIDATED', ?, now())",
                transaction,
                account,
                author);
        return transaction;
    }

    private void payment(UUID due, UUID transaction, long amount, UUID author) {
        jdbc.update(
                "insert into due_payment (id, due_id, cash_transaction_id, amount, paid_on, recorded_by, recorded_at)"
                        + " values (?, ?, ?, ?, current_date, ?, now())",
                UUID.randomUUID(),
                due,
                transaction,
                amount,
                author);
    }

    @Test
    void memberShapeIsEnforced() {
        var author = createUser("auteur-v014@exemple.test", "TREASURER", "ACTIVE");
        member(author, "ACTIVE", null, "22334455", null);
        member(author, "ACTIVE", null, "+33612345678", null);
        member(author, "FORMER", "2026-01-01", "22334455", null);
        member(author, "ACTIVE", null, null, "2026-01-01T00:00:00Z");
        assertThatThrownBy(() -> member(author, "GONE", null, "22334455", null))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> member(author, "FORMER", null, "22334455", null))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> member(author, "ACTIVE", "2026-01-01", "22334455", null))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> member(author, "ACTIVE", null, null, null))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> member(author, "ACTIVE", null, "12345678", null))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> member(author, "ACTIVE", null, "22334455", "2026-01-01T00:00:00Z"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void scaleAndDueShapeIsEnforced() {
        var author = createUser("bareme-v014@exemple.test", "ADMIN", "ACTIVE");
        jdbc.update(
                "insert into due_scale (fiscal_year, amount, deadline, updated_by, updated_at)"
                        + " values (2026, 500, '2026-10-01', ?, now())",
                author);
        assertThatThrownBy(() -> jdbc.update(
                        "insert into due_scale (fiscal_year, amount, deadline, updated_by, updated_at)"
                                + " values (2027, 0, '2027-10-01', ?, now())",
                        author))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(
                        "insert into due_scale (fiscal_year, amount, deadline, updated_by, updated_at)"
                                + " values (2028, 500, '2030-10-01', ?, now())",
                        author))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(
                        "insert into due_scale (fiscal_year, amount, deadline, updated_by, updated_at)"
                                + " values (1999, 500, '1999-10-01', ?, now())",
                        author))
                .isInstanceOf(DataIntegrityViolationException.class);

        var member = member(author, "ACTIVE", null, "33445566", null);
        due(member, 2026, null, null);
        due(member, 2027, 0L, "Exonération décidée par le bureau");
        assertThatThrownBy(() -> due(member, 2026, null, null)).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> due(member, 2028, 100L, null)).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> due(member, 2029, -1L, "x")).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void paymentIsTiedToOneCashTransaction() {
        var author = createUser("paiement-v014@exemple.test", "TREASURER", "ACTIVE");
        var due = due(member(author, "ACTIVE", null, "44556677", null), 2026, null, null);
        var transaction = cashIncome(author);
        payment(due, transaction, 10, author);
        assertThatThrownBy(() -> payment(due, transaction, 10, author))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> payment(due, cashIncome(author), 0, author))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> payment(due, UUID.randomUUID(), 10, author))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
