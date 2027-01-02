package mr.cjd.site.clubimport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** SPEC 038, US1-3 à US1-5 : caisse reprise, totaux, tout ou rien. */
class ImportCashTests extends LoadedImportTest {

    @Test
    @DisplayName("US1-3 : adhésions, entrées et sorties aux dates du classeur, dans leur catégorie")
    void operationsKeepDateAndCategory() {
        assertThat(jdbc.queryForList(
                        "select t.transaction_date || '|' || c.name_fr || '|' || t.amount || '|' ||"
                                + " coalesce(t.payee, '-') || '|' || t.donor_anonymous || '|' || t.status"
                                + " from cash_transaction t join cash_category c on c.id = t.category_id"
                                + " where not t.date_pending order by t.transaction_date, t.number_seq",
                        String.class))
                .containsExactly(
                        "2025-07-10|Adhésion|50|-|false|VALIDATED",
                        "2025-09-20|Don|1000|Donateur Imaginaire|false|VALIDATED",
                        "2025-10-01|Cours et fournitures|600|Librairie Imaginaire|false|VALIDATED",
                        "2025-10-02|Frais financiers|100|[À CONFIRMER]|false|VALIDATED",
                        "2025-10-05|Don|400|-|true|VALIDATED",
                        "2025-11-05|Autre|100|-|false|VALIDATED",
                        "2026-01-15|Adhésion|50|-|false|VALIDATED",
                        "2026-03-01|Adhésion|50|-|false|VALIDATED");
    }

    @Test
    @DisplayName("US1-4 : un seul compte, Masrvi, dont le solde est celui des classeurs")
    void balanceMatchesWorkbooks() {
        assertThat(jdbc.queryForList(
                        "select name || '|' || type || '|' || opening_balance from cash_account", String.class))
                .containsExactly("Masrvi|MASRVI|0");
        assertThat(summary.balance()).isEqualTo(SampleWorkbooks.BALANCE);
        var account = jdbc.queryForObject("select id from cash_account", UUID.class);
        assertThat(balance(openSession("TREASURER").browser(), account)).isEqualTo(SampleWorkbooks.BALANCE);
    }

    @Test
    @DisplayName("FR-002 : un échec en cours de chargement n'enregistre rien")
    void failureLoadsNothing() {
        var data = data(new SampleWorkbooks());
        jdbc.update(
                "truncate due_payment_month, due_payment, due_month, due, due_scale_amount, due_scale, member cascade");
        jdbc.update("truncate cash_transaction, cash_account cascade");
        jdbc.update("delete from club_data_import");
        // La dernière catégorie disparaît entre le contrôle et le chargement.
        jdbc.update("update cash_category set active = false where name_fr = 'Frais financiers'");

        assertThatThrownBy(() -> loader.load(data, author)).isInstanceOf(IllegalStateException.class);

        assertThat(jdbc.queryForObject("select count(*) from member", Long.class))
                .isZero();
        assertThat(jdbc.queryForObject("select count(*) from cash_account", Long.class))
                .isZero();
        assertThat(jdbc.queryForObject("select count(*) from club_data_import", Long.class))
                .isZero();
    }
}
