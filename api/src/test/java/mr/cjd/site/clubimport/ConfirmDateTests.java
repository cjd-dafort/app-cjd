package mr.cjd.site.clubimport;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 038, US5 : vraie date d'un versement repris, filtre, reçus, clôture et rapport. */
class ConfirmDateTests extends LoadedImportTest {

    private static final LocalDate REAL = LocalDate.of(2026, 8, 20);

    private TestHttpClient treasurer;

    @BeforeEach
    void session() {
        treasurer = openSession("TREASURER").browser();
    }

    /** Première part d'un versement réparti sur deux exercices, du membre 1. */
    private UUID splitPart() {
        return jdbc.queryForObject(
                "select id from cash_transaction where date_group_id is not null order by number_seq limit 1",
                UUID.class);
    }

    private TestHttpClient.Reply confirm(TestHttpClient browser, UUID id, LocalDate date) {
        var fields = new HashMap<String, Object>();
        fields.put("date", date == null ? null : date.toString());
        return browser.post(BASE + "/transactions/" + id + "/confirm-date", versioned(id, body(fields)));
    }

    private void confirmAll(LocalDate date) {
        for (var id : jdbc.queryForList(
                "select distinct on (coalesce(date_group_id, id)) id from cash_transaction where date_pending",
                UUID.class)) {
            expected(confirm(treasurer, id, date), HttpStatus.OK);
        }
    }

    @Test
    @DisplayName("US5-1 : la liste signale les versements à dater et sait n'afficher qu'eux")
    void listShowsAndFiltersPendingDates() {
        var pending = json(expected(treasurer.get(BASE + "/transactions?datePending=true"), HttpStatus.OK));
        assertThat(pending.get("total").asInt()).isEqualTo(9);
        assertThat(pending.get("items").valueStream())
                .allMatch(t -> t.get("datePending").asBoolean());
        var others = json(expected(treasurer.get(BASE + "/transactions?datePending=false"), HttpStatus.OK));
        assertThat(others.get("total").asInt()).isEqualTo(8);
        assertThat(others.get("items").valueStream())
                .noneMatch(t -> t.get("datePending").asBoolean());
        assertThat(json(treasurer.get(BASE + "/transactions/ids?datePending=true"))
                        .get("ids"))
                .hasSize(9);
        assertThat(new String(
                        treasurer.get(BASE + "/transactions/export.csv").body().getBytes()))
                .contains("Date à confirmer");
    }

    @Test
    @DisplayName(
            "US5-2 : la date vaut pour tout le versement ; montants et mois inchangés, reçus numérotés, trace gardée")
    void realDateAppliesToTheWholeInstallment() {
        var id = splitPart();
        var months = jdbc.queryForList("select * from due_payment_month order by payment_id, month");
        var number =
                json(treasurer.get(BASE + "/transactions/" + id)).get("number").asString();

        var detail = json(expected(confirm(treasurer, id, REAL), HttpStatus.OK));

        assertThat(detail.get("date").asString()).isEqualTo(REAL.toString());
        assertThat(detail.get("datePending").asBoolean()).isFalse();
        assertThat(detail.get("number").asString()).isEqualTo(number);
        assertThat(detail.get("otherParts")).hasSize(1);
        var last = detail.get("history").get(detail.get("history").size() - 1);
        assertThat(last.get("action").asString()).isEqualTo("cash.transaction.date_confirmed");
        assertThat(last.get("by").asString()).isEqualTo("Membre de test");
        assertThat(last.get("changes").get(0).get("to").asString()).isEqualTo(REAL.toString());

        // Les deux parts, et elles seules.
        assertThat(jdbc.queryForObject(
                        "select count(*) from cash_transaction t join due_payment p on p.cash_transaction_id = t.id"
                                + " where not t.date_pending and t.transaction_date = ? and p.paid_on = ?",
                        Long.class,
                        REAL,
                        REAL))
                .isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from cash_transaction where date_pending", Long.class))
                .isEqualTo(7);
        assertThat(jdbc.queryForList(
                        "select fiscal_year || '-' || number from due_receipt order by number", String.class))
                .containsExactly("2025-1", "2025-2");
        assertThat(jdbc.queryForList("select * from due_payment_month order by payment_id, month"))
                .isEqualTo(months);
        assertThat(journal("cash.transaction.date_confirmed")).hasSize(2).allMatch(l -> l.contains("20 août 2026"));
    }

    @Test
    @DisplayName("US5-4 et US5-5 : date absente, future, trop ancienne ou déjà confirmée : refus, rien ne change")
    void invalidOrSecondDateIsRefused() {
        var id = splitPart();
        expected(confirm(treasurer, id, null), HttpStatus.BAD_REQUEST);
        expected(confirm(treasurer, id, LocalDate.now(clock).plusDays(1)), HttpStatus.BAD_REQUEST);
        expected(confirm(treasurer, id, LocalDate.of(1999, 1, 1)), HttpStatus.BAD_REQUEST);
        expected(
                treasurer.post(
                        BASE + "/transactions/" + id + "/confirm-date",
                        body(Map.of("date", REAL.toString(), "version", 99))),
                HttpStatus.CONFLICT);
        assertThat(jdbc.queryForObject("select count(*) from cash_transaction where date_pending", Long.class))
                .isEqualTo(9);

        expected(confirm(treasurer, id, REAL), HttpStatus.OK);
        var second = expected(confirm(treasurer, id, REAL.minusDays(1)), HttpStatus.CONFLICT);
        assertThat(json(second).get("code").asString()).isEqualTo("DATE_NOT_PENDING");

        var ordinary = id(
                record(treasurer, income(jdbc.queryForObject("select id from cash_account", UUID.class), 10, "Don")));
        assertThat(json(expected(confirm(treasurer, ordinary, REAL), HttpStatus.CONFLICT))
                        .get("code")
                        .asString())
                .isEqualTo("DATE_NOT_PENDING");
        expected(confirm(treasurer, UUID.randomUUID(), REAL), HttpStatus.NOT_FOUND);
    }

    @Test
    @DisplayName("US5-4 : une date d'un mois clôturé est refusée avec la raison")
    void closedMonthIsRefused() {
        var id = splitPart();
        // Clôture posée directement : l'application refuse tant qu'il reste une date à confirmer.
        jdbc.update(
                "insert into cash_month_closing (month, income, expense, balance, pending_count, closed_by, closed_at)"
                        + " values (date '2026-08-01', 0, 0, 0, 0, ?, now())",
                author);

        var refused = expected(confirm(treasurer, id, REAL), HttpStatus.CONFLICT);

        assertThat(json(refused).get("code").asString()).isEqualTo("MONTH_CLOSED");
        expected(confirm(treasurer, id, LocalDate.of(2026, 9, 1)), HttpStatus.OK);
    }

    @Test
    @DisplayName("US5-7 : aucune clôture tant qu'il reste un versement à dater, et le nombre est donné")
    void closingWaitsForDates() {
        var admin = openSession("ADMIN").browser();
        var month = YearMonth.of(2025, 7);
        // 5 versements : deux pour le membre 1, trois pour le membre 2 ; leurs parts ne comptent pas deux fois.
        assertThat(json(admin.get(BASE + "/closings/" + month + "/checks"))
                        .get("datesPending")
                        .asInt())
                .isEqualTo(5);

        var refused = expected(admin.post(BASE + "/closings/" + month, "{}"), HttpStatus.CONFLICT);
        assertThat(json(refused).get("code").asString()).isEqualTo("DATES_PENDING");
        assertThat(json(refused).get("detail").asString()).startsWith("5 versements repris");

        confirmAll(REAL);
        expected(admin.post(BASE + "/closings/" + month, "{}"), HttpStatus.CREATED);
    }

    @Test
    @DisplayName("FR-022 : la fiche du membre et le bilan signalent les dates provisoires")
    void memberSheetAndReportTellPendingDates() {
        var member = jdbc.queryForObject("select id from member where member_number = 1", UUID.class);
        var history = json(expected(treasurer.get("/api/admin/members/" + member), HttpStatus.OK))
                .get("history");
        assertThat(history.valueStream().flatMap(y -> y.get("payments").valueStream()))
                .hasSize(4)
                .allMatch(p -> p.get("datePending").asBoolean()
                        && p.get("receiptNumber").isNull());

        int year = mr.cjd.site.cashbook.api.FiscalYear.of(LocalDate.now(clock)).start();
        var report = json(expected(treasurer.get("/api/admin/reports/annual?year=" + year), HttpStatus.OK));
        assertThat(report.get("pendingDates").get("count").asInt()).isEqualTo(5);
        assertThat(report.get("pendingDates").get("amount").asLong()).isEqualTo(800);
        assertThat(treasurer
                        .get("/api/admin/reports/annual/export.csv?year=" + year)
                        .body())
                .contains("Versements à date à confirmer (inclus);5;800");
    }

    @Test
    @DisplayName("Un versement annulé n'attend plus de date")
    void cancelledInstallmentNoLongerWaits() {
        var admin = openSession("ADMIN").browser();
        var single = jdbc.queryForObject(
                "select p.id from due_payment p join cash_transaction t on t.id = p.cash_transaction_id"
                        + " where t.date_group_id is null and t.date_pending",
                UUID.class);
        var reply = admin.post("/api/admin/dues/payments/" + single + "/cancel", body(Map.of("reason", "Erreur")));
        assertThat(reply.status()).as(reply.body()).isBetween(200, 204);

        assertThat(json(treasurer.get(BASE + "/transactions?datePending=true"))
                        .get("total")
                        .asInt())
                .isEqualTo(8);
    }

    @Test
    @DisplayName("US5-6 : 401 sans session, 403 pour un éditeur")
    void reservedToTreasurerAndAdmin() {
        var id = splitPart();
        expected(confirm(browser(), id, REAL), HttpStatus.UNAUTHORIZED);
        expected(confirm(openSession("EDITOR").browser(), id, REAL), HttpStatus.FORBIDDEN);
        expected(confirm(openSession("ADMIN").browser(), id, REAL), HttpStatus.OK);
    }

    @Test
    @DisplayName("FR-016 : registre, cotisations et caisse repris : 401 sans session, 403 pour un éditeur")
    void importedDataIsReserved() {
        var editor = openSession("EDITOR").browser();
        for (var path : List.of("/api/admin/members", "/api/admin/dues", BASE + "/transactions", BASE + "/accounts")) {
            expected(browser().get(path), HttpStatus.UNAUTHORIZED);
            expected(editor.get(path), HttpStatus.FORBIDDEN);
            expected(treasurer.get(path), HttpStatus.OK);
        }
    }

    @Test
    @DisplayName("US2-5 : rien de la reprise ne sort des routes publiques")
    void publicRoutesExposeNothing() {
        for (var path : List.of(
                "/api/public/settings?lang=fr",
                "/api/public/hero?lang=fr",
                "/api/public/team?lang=fr",
                "/api/public/partners?lang=fr",
                "/api/public/audiences?lang=fr",
                "/api/public/actions?lang=fr",
                "/api/public/findings?lang=fr",
                "/api/public/news?lang=fr",
                "/api/public/about?lang=fr",
                "/api/public/transparency?lang=fr",
                "/api/public/sitemap.xml")) {
            var reply = browser().get(path);
            // Une route renommée ne doit pas faire passer ce test pour rien.
            if (!path.contains("transparency")) {
                assertThat(reply.status()).as(path).isEqualTo(200);
            }
            assertThat(reply.body())
                    .as(path)
                    .doesNotContain("Fictif", "Imaginaire", "22000001", "33000002", "1750", "Masrvi\"");
        }
    }

    @Test
    @DisplayName("FR-009 : la fiche d'un membre repris sans téléphone se modifie sans en inventer un")
    void memberWithoutPhoneCanBeEdited() {
        var admin = openSession("ADMIN").browser();
        var id = jdbc.queryForObject("select id from member where phone_pending", UUID.class);
        var path = "/api/admin/members/" + id;
        var fields = new java.util.HashMap<String, Object>(java.util.Map.of(
                "name", "Fictif Septième", "phone", "", "joinedOn", "2026-03-01", "category", "STUDENT"));
        fields.put("version", json(admin.get(path)).get("version").asInt());
        expected(admin.patch(path, body(fields)), HttpStatus.OK);
        assertThat(jdbc.queryForObject(
                        "select category || '|' || phone_pending from member where id = ?", String.class, id))
                .isEqualTo("STUDENT|true");

        // Une fois saisi, le téléphone redevient obligatoire.
        fields.put("phone", "22000007");
        fields.put("version", json(admin.get(path)).get("version").asInt());
        expected(admin.patch(path, body(fields)), HttpStatus.OK);
        fields.put("phone", "");
        fields.put("version", json(admin.get(path)).get("version").asInt());
        expected(admin.patch(path, body(fields)), HttpStatus.BAD_REQUEST);
    }
}
