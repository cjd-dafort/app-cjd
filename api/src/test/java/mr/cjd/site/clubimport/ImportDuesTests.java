package mr.cjd.site.clubimport;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 038, US1-2 : versements répartis en mois depuis l'adhésion (FR-008). */
class ImportDuesTests extends LoadedImportTest {

    private List<String> months(int number) {
        // Mois civil de chaque part : 0 = septembre de l'exercice.
        return jdbc.queryForList(
                "select to_char(make_date(d.fiscal_year, 9, 1) + make_interval(months => m.month::int), 'YYYY-MM')"
                        + " || ':' || sum(m.amount) from due_payment_month m join due_payment p on p.id = m.payment_id"
                        + " join due d on d.id = p.due_id join member b on b.id = d.member_id"
                        + " where b.member_number = ? group by d.fiscal_year, m.month order by d.fiscal_year, m.month",
                String.class,
                number);
    }

    @Test
    @DisplayName("FR-008 : les mois couverts se suivent depuis le mois d'adhésion, avances comprises")
    void monthsFollowEachOtherFromJoining() {
        assertThat(months(1))
                .hasSize(18)
                .startsWith("2025-07:20", "2025-08:20", "2025-09:20")
                .endsWith("2026-12:20");
        assertThat(months(2)).hasSize(22).startsWith("2026-01:20").endsWith("2027-10:20");
        assertThat(months(7)).isEmpty();
    }

    @Test
    @DisplayName("R-04 : un versement à cheval sur deux exercices donne deux recettes liées")
    void installmentIsSplitByFiscalYear() {
        assertThat(jdbc.queryForList(
                        "select d.fiscal_year || ':' || p.amount || ':' || (t.date_group_id is not null)"
                                + " from due_payment p join due d on d.id = p.due_id join member b on b.id ="
                                + " d.member_id join cash_transaction t on t.id = p.cash_transaction_id"
                                + " where b.member_number = 1 order by t.number_seq",
                        String.class))
                // 2025 : juillet-août puis septembre-décembre ; 2026 : janvier-août puis septembre-décembre.
                .containsExactly("2024:40:true", "2025:80:true", "2025:160:true", "2026:80:true");
        assertThat(jdbc.queryForObject("select count(distinct date_group_id) from cash_transaction", Long.class))
                .isEqualTo(4);
    }

    @Test
    @DisplayName("FR-007 et FR-022 : une recette « Cotisation » par paiement, à date provisoire et sans reçu")
    void everyPaymentHasItsIncome() {
        assertThat(jdbc.queryForObject(
                        "select count(*) from due_payment p join cash_transaction t on t.id = p.cash_transaction_id"
                                + " where t.amount = p.amount and t.date_pending and t.imported and t.status ="
                                + " 'VALIDATED' and t.transaction_date = p.paid_on and t.category_id = ?",
                        Long.class,
                        DUE))
                .isEqualTo(jdbc.queryForObject("select count(*) from due_payment", Long.class))
                .isEqualTo(9);
        assertThat(jdbc.queryForObject("select count(*) from due_receipt", Long.class))
                .isZero();
        assertThat(jdbc.queryForObject(
                        "select sum(amount) from cash_transaction where category_id = ?", Long.class, DUE))
                .isEqualTo(800);
    }

    @Test
    @DisplayName("Barème : un montant par exercice couvert, pour « Membre actif » seulement")
    void scaleCoversActiveMembersOnly() {
        assertThat(jdbc.queryForList(
                        "select fiscal_year || ':' || category || ':' || amount from due_scale_amount order by 1",
                        String.class))
                .containsExactly(
                        "2024:ACTIVE_MEMBER:20",
                        "2025:ACTIVE_MEMBER:20",
                        "2026:ACTIVE_MEMBER:20",
                        "2027:ACTIVE_MEMBER:20");
    }

    @Test
    @DisplayName("US1-2 : l'écran « Cotisations » encaisse le total du classeur")
    void duesScreenShowsWorkbookTotals() {
        var treasurer = openSession("TREASURER").browser();
        long collected = 0;
        for (int year = 2024; year <= 2027; year++) {
            var page = json(expected(treasurer.get("/api/admin/dues?fiscalYear=" + year), HttpStatus.OK));
            for (var line : page.get("lines")) {
                collected += line.get("paid").asLong();
            }
        }
        assertThat(collected).isEqualTo(800);
    }
}
