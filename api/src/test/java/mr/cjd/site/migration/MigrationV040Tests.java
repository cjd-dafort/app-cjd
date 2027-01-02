package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;

/** SPEC 038, T005 : opérations reprises, date à confirmer et téléphone absent (data-model.md). */
class MigrationV040Tests extends AuthIntegrationTest {

    private static final String DONATION = "00000000-0000-7013-8000-000000000001";
    private static final String OTHER_EXPENSE = "00000000-0000-7013-8000-000000000005";

    private UUID author;
    private UUID account;

    @BeforeEach
    void accounts() {
        author = createUser("auteur-" + UUID.randomUUID() + "@exemple.test", "ADMIN", "ACTIVE");
        account = UUID.randomUUID();
        jdbc.update(
                "insert into cash_account (id, name, type, opening_balance, active, created_at, created_by, version)"
                        + " values (?, ?, 'MASRVI', 0, true, now(), ?, 0)",
                account,
                "Compte V040 " + account,
                author);
    }

    private UUID operation(String type, boolean imported, boolean datePending) {
        var id = UUID.randomUUID();
        jdbc.update(
                "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id, label,"
                        + " status, created_by, created_at, imported, date_pending)"
                        + " values (?, ?, date '2026-10-15', 10, ?, ?::uuid, 'Reprise', 'VALIDATED', ?, now(), ?, ?)",
                id,
                type,
                account,
                "INCOME".equals(type) ? DONATION : OTHER_EXPENSE,
                author,
                imported,
                datePending);
        return id;
    }

    private void confirm(UUID id, String more) {
        jdbc.update(
                "update cash_transaction set transaction_date = date '2026-09-20', date_pending = false,"
                        + " updated_by = ?, updated_at = now(), version = version + 1" + more + " where id = ?",
                author,
                id);
    }

    @Test
    @DisplayName("L'API N-1 insère sans les nouvelles colonnes : opération ordinaire")
    void previousVersionStillInserts() {
        var id = UUID.randomUUID();
        jdbc.update(
                "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id, label,"
                        + " status, created_by, created_at) values (?, 'INCOME', current_date, 10, ?, ?::uuid, 'Don',"
                        + " 'VALIDATED', ?, now())",
                id,
                account,
                DONATION,
                author);
        assertThat(jdbc.queryForMap("select imported, date_pending from cash_transaction where id = ?", id))
                .containsEntry("imported", false)
                .containsEntry("date_pending", false);
    }

    @Test
    @DisplayName("La date provisoire se remplace une seule fois, et rien d'autre ne change avec elle")
    void provisionalDateIsReplacedOnce() {
        var id = operation("INCOME", true, true);

        assertThatThrownBy(() -> confirm(id, ", amount = 20")).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> confirm(id, ", label = 'Autre'")).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update(
                        "update cash_transaction set transaction_date = date '2026-09-20' where id = ?", id))
                .as("sans confirmer, la date reste figée")
                .isInstanceOf(DataAccessException.class);
        confirm(id, "");
        assertThatThrownBy(() -> confirm(id, "")).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update("update cash_transaction set date_pending = true where id = ?", id))
                .isInstanceOf(DataAccessException.class);
    }

    @Test
    @DisplayName("Les marques de la reprise sont fixes et réservées aux opérations reprises")
    void importMarksAreFixed() {
        var ordinary = operation("INCOME", false, false);
        assertThatThrownBy(() -> jdbc.update("update cash_transaction set imported = true where id = ?", ordinary))
                .isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> confirm(ordinary, "")).isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> operation("INCOME", false, true)).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> operation("EXPENSE", true, true)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    @DisplayName("Une dépense reprise ne se modifie pas, alors qu'une dépense récente le peut encore")
    void importedExpenseIsNotEditable() {
        var edit = "update cash_transaction set amount = 12, updated_by = created_by, updated_at = now() where id = ?";
        var ordinary = operation("EXPENSE", false, false);
        var imported = operation("EXPENSE", true, false);
        assertThatCode(() -> jdbc.update(edit, ordinary)).doesNotThrowAnyException();
        assertThatThrownBy(() -> jdbc.update(edit, imported)).isInstanceOf(DataAccessException.class);
    }

    @Test
    @DisplayName("Un versement à confirmer s'annule encore, sans perdre sa marque")
    void pendingOperationCanStillBeCancelled() {
        var id = operation("INCOME", true, true);
        var cancel = "update cash_transaction set status = 'CANCELLED', cancelled_by = created_by,"
                + " cancelled_at = now(), cancel_reason = 'Erreur'";
        assertThatThrownBy(() -> jdbc.update(cancel + ", date_pending = false where id = ?", id))
                .isInstanceOf(DataAccessException.class);
        assertThat(jdbc.update(cancel + " where id = ?", id)).isEqualTo(1);
    }

    @Test
    @DisplayName("Le téléphone ne manque que s'il est marqué à confirmer, et l'API N-1 peut le compléter")
    void missingPhoneMustBeMarked() {
        assertThatThrownBy(() -> member(false)).isInstanceOf(DataIntegrityViolationException.class);
        var id = member(true);
        assertThat(jdbc.update("update member set phone = '22334455' where id = ?", id))
                .isEqualTo(1);
    }

    private UUID member(boolean phonePending) {
        var id = UUID.randomUUID();
        jdbc.update(
                "insert into member (id, name, joined_on, status, search_key, created_by, created_at, updated_at,"
                        + " phone_pending) values (?, 'Membre fictif', current_date, 'ACTIVE', 'membre fictif', ?,"
                        + " now(), now(), ?)",
                id,
                author,
                phonePending);
        return id;
    }

    @Test
    @DisplayName("Une base ne garde la trace que d'un seul chargement")
    void onlyOneImportPerDatabase() {
        var insert = "insert into club_data_import (id, imported_at, imported_by, member_count, operation_count)"
                + " values (?, now(), ?, 1, 1)";
        assertThatThrownBy(() -> jdbc.update(insert, 2, author)).isInstanceOf(DataIntegrityViolationException.class);
    }
}
