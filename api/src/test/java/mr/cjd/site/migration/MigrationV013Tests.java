package mr.cjd.site.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** SPEC 013, T005 : V013 appliquée — catégories initiales, rôle TREASURER admis, contraintes de forme actives. */
class MigrationV013Tests extends AuthIntegrationTest {

    @Test
    void initialCategoriesArePresent() {
        var income = jdbc.queryForList(
                "select name_fr from cash_category where direction = 'INCOME' order by name_fr", String.class);
        assertThat(income).contains("Autre", "Cotisation", "Don", "Subvention");
        assertThat(jdbc.queryForObject(
                        "select system_code from cash_category where name_fr = 'Cotisation'", String.class))
                .isEqualTo("DUE");
        assertThat(jdbc.queryForObject("select count(*) from cash_category where direction = 'EXPENSE'", Integer.class))
                .isGreaterThanOrEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from cash_category where name_ar = ''", Integer.class))
                .isZero();
    }

    @Test
    void treasurerRoleIsAllowedButNotAnUnknownRole() {
        createUser("tresorier-v013@exemple.test", "TREASURER", "ACTIVE");
        assertThatThrownBy(() -> createUser("autre-v013@exemple.test", "ACCOUNTANT", "ACTIVE"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void shapeConstraintsRejectInvalidRows() {
        var user = createUser("auteur-v013@exemple.test", "TREASURER", "ACTIVE");
        var account = UUID.randomUUID();
        jdbc.update(
                "insert into cash_account (id, name, type, opening_balance, active, created_at, created_by, updated_at,"
                        + " updated_by, version) values (?, 'Essai V013', 'CASH', 0, true, now(), ?, now(), ?, 0)",
                account,
                user,
                user);
        // la ligne valide de référence passe : seules les variantes fautives échouent
        jdbc.update(
                "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id, label,"
                        + " status, created_by, created_at) values (?, 'INCOME', current_date, 10, ?,"
                        + " '00000000-0000-7013-8000-000000000001', 'x', 'VALIDATED', ?, now())",
                UUID.randomUUID(),
                account,
                user);
        // montant nul refusé
        assertThatThrownBy(() -> jdbc.update(
                        "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id,"
                                + " label, status, created_by, created_at) values (?, 'INCOME', current_date, 0, ?,"
                                + " '00000000-0000-7013-8000-000000000001', 'x', 'VALIDATED', ?, now())",
                        UUID.randomUUID(),
                        account,
                        user))
                .isInstanceOf(DataIntegrityViolationException.class);
        // une recette n'est jamais « en attente »
        assertThatThrownBy(() -> jdbc.update(
                        "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id,"
                                + " label, status, created_by, created_at) values (?, 'INCOME', current_date, 10, ?,"
                                + " '00000000-0000-7013-8000-000000000001', 'x', 'PENDING', ?, now())",
                        UUID.randomUUID(),
                        account,
                        user))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
