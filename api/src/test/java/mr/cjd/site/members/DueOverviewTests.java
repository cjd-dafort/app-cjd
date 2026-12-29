package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** SPEC 022, US1 (T037) : indicateurs, états par mois, filtres, anciens membres, export, volume. */
class DueOverviewTests extends MembersIntegrationTest {

    @Autowired
    private jakarta.persistence.EntityManagerFactory factory;

    @Test
    void indicatorsAddUpWithDifferentAmountsPerCategory() {
        var admin = openSession("ADMIN").browser();
        // Exercice précédent : ses douze mois sont échus, les impayés sont « En retard ».
        int year = pastYear();
        scale(admin, year, Map.of("ACTIVE_MEMBER", 500, "STUDENT", 200));
        var account = account(admin, "Caisse suivi", "CASH", 0);
        var upToDate = member(admin, "À jour");
        expected(pay(admin, upToDate, year, payment(account, 6000)), HttpStatus.CREATED);
        var partial = member(admin, "Partiel", "STUDENT");
        expected(pay(admin, partial, year, payment(account, 300)), HttpStatus.CREATED);
        var late = member(admin, "En retard", "STUDENT");
        var unknown = member(admin, "Catégorie sans montant", "BOARD");

        var overview = overview(admin, year);
        var counts = overview.get("counts");
        assertThat(counts.get("upToDate").asLong()).isEqualTo(1);
        assertThat(counts.get("partial").asLong()).isEqualTo(1);
        assertThat(counts.get("late").asLong()).isEqualTo(1);
        assertThat(counts.get("unknownAmount").asLong()).isEqualTo(1);
        assertThat(overview.get("collected").asLong()).isEqualTo(6300);
        assertThat(overview.get("expectedToDate").asLong()).isEqualTo(6000 + 2400 + 2400);
        assertThat(overview.get("remainingDue").asLong()).isEqualTo(2100 + 2400);
        assertThat(overview.get("scale").get("amounts").get("BOARD").isNull()).isTrue();
        assertThat(lineOf(overview, partial)
                        .get("months")
                        .get(1)
                        .get("remaining")
                        .asLong())
                .isEqualTo(100);
        // SC-004 : « montant à confirmer » n'est jamais en retard.
        assertThat(lineOf(overview, unknown).get("remainingDue").asLong()).isZero();

        var behind = json(
                expected(admin.get(DUES + "?fiscalYear=" + year + "&status=LATE&category=STUDENT"), HttpStatus.OK));
        assertThat(behind.get("lines").size()).isEqualTo(1);
        assertThat(behind.get("lines").get(0).get("memberId").asString()).isEqualTo(late.toString());
    }

    @Test
    void aGapBeforeAMonthPaidInAdvanceIsStillDue() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 500);
        var account = account(admin, "Caisse trou", "CASH", 0);
        var id = member(admin, "Trou");
        expected(pay(admin, id, pastYear(), payment(account, 1500, 1500, List.of(0, 1, 3))), HttpStatus.CREATED);
        var line = lineOf(overview(admin, pastYear()), id);
        assertThat(line.get("status").asString()).isEqualTo("LATE");
        assertThat(line.get("months").get(2).get("state").asString()).isEqualTo("DUE");
        assertThat(line.get("months").get(3).get("state").asString()).isEqualTo("PAID");
        // « Payé jusqu'à » s'arrête à la suite continue : octobre.
        assertThat(line.get("paidThrough").asInt()).isEqualTo(1);
    }

    @Test
    void exemptMembersAreNeverLateAndMissingCategoriesAreCounted() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        exempt(admin, member(admin, "Exempté"));
        var fields = memberFields("Sans catégorie", nextPhone());
        fields.put("category", null);
        expected(admin.post(MEMBERS, body(fields)), HttpStatus.CREATED);
        var overview = overview(admin, currentYear());
        assertThat(overview.get("counts").get("late").asLong()).isZero();
        assertThat(overview.get("counts").get("partial").asLong()).isZero();
        assertThat(overview.get("counts").get("exempt").asLong()).isEqualTo(1);
        assertThat(overview.get("missingCategory").asLong()).isEqualTo(1);
        assertThat(overview.get("remainingDue").asLong()).isZero();
    }

    @Test
    void formerMembersLeaveTheListButTheirPaymentsStayCollected() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(admin, "Caisse ancien", "CASH", 0);
        var id = member(admin, "Ancien");
        expected(pay(admin, id, currentYear(), payment(account, 500)), HttpStatus.CREATED);
        jdbc.update(
                "update member set status = 'FORMER', left_at = ? where id = ?::uuid", LocalDate.now(), id.toString());
        var overview = overview(admin, currentYear());
        assertThat(overview.get("lines").size()).isZero();
        assertThat(overview.get("collected").asLong()).isEqualTo(500);
    }

    @Test
    void collectedEqualsDueIncomesInCashbook() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(admin, "Caisse SC-002", "CASH", 0);
        var a = member(admin, "A");
        var b = member(admin, "B");
        expected(pay(admin, a, currentYear(), payment(account, 500)), HttpStatus.CREATED);
        var cancelled = json(expected(pay(admin, b, currentYear(), payment(account, 200)), HttpStatus.CREATED));
        expected(
                admin.post(DUES + "/payments/" + cancelled.get("id").asString() + "/cancel", "{\"reason\":\"erreur\"}"),
                HttpStatus.NO_CONTENT);
        expected(pay(admin, b, currentYear(), payment(account, 100)), HttpStatus.CREATED);
        assertThat(overview(admin, currentYear()).get("collected").asLong())
                .isEqualTo(dueIncomes())
                .isEqualTo(600);
    }

    @Test
    void exportHasOneColumnPerMonthAndIsLogged() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 500);
        var account = account(admin, "Caisse export", "CASH", 0);
        var fields = memberFields("Export Un", nextPhone());
        fields.put("joinedOn", LocalDate.of(pastYear(), 10, 12).toString());
        var id = id(json(expected(admin.post(MEMBERS, body(fields)), HttpStatus.CREATED)));
        expected(pay(admin, id, pastYear(), payment(account, 700)), HttpStatus.CREATED);
        var reply = admin.getBytes(DUES + "/export.csv?fiscalYear=" + pastYear());
        var lines = new String(reply.bytes(), StandardCharsets.UTF_8).split("\r\n");
        var header = lines[0].split(";");
        assertThat(header).hasSize(18).contains("Catégorie", "sept.", "août", "Reste dû à ce jour (MRU)");
        assertThat(lines[1].split(";"))
                .containsSubsequence(
                        "Export Un", "Membre actif", "Partiel", "500", "Non concerné", "Payé", "Partiel", "Dû")
                .endsWith("700", "4800");
        assertThat(auditActions()).contains("due.export");
        // Onglet « En retard ou partiel » de l'écran : le membre partiel y est, et seuls les retards ou partiels.
        var behind = new String(
                admin.getBytes(DUES + "/export.csv?fiscalYear=" + pastYear() + "&behind=true")
                        .bytes(),
                StandardCharsets.UTF_8);
        assertThat(behind).contains("Export Un").doesNotContain("À jour", "Exempté;");
        // Sur ordinateur : les lignes affichées, et elles seules.
        var year = "{\"fiscalYear\":" + pastYear();
        assertThat(expected(admin.post(DUES + "/export.csv", year + ",\"ids\":[\"" + id + "\"]}"), HttpStatus.OK)
                        .body()
                        .split("\r\n"))
                .hasSize(2);
        assertThat(expected(admin.post(DUES + "/export.csv", year + ",\"ids\":[]}"), HttpStatus.OK)
                        .body())
                .doesNotContain("Export Un");
    }

    @Test
    void twoHundredMembersAreReadWithoutOneQueryEach() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var author = jdbc.queryForObject("select id from users limit 1", UUID.class);
        for (int i = 0; i < 200; i++) {
            var id = UUID.randomUUID();
            jdbc.update(
                    "insert into member (id, name, search_key, phone, joined_on, status, category, version,"
                            + " created_by, created_at, updated_at) values (?, ?, ?, ?, ?, 'ACTIVE', 'ACTIVE_MEMBER', 0, ?, now(), now())",
                    id,
                    "Membre " + i,
                    "membre " + i,
                    String.valueOf(47000000 + i),
                    LocalDate.now().minusYears(3),
                    author);
            jdbc.update(
                    "insert into due (id, member_id, fiscal_year, version) values (?, ?, ?, 0)",
                    UUID.randomUUID(),
                    id,
                    currentYear());
        }
        var statistics = factory.unwrap(SessionFactory.class).getStatistics();
        boolean enabled = statistics.isStatisticsEnabled();
        statistics.setStatisticsEnabled(true);
        try {
            statistics.clear();
            assertThat(overview(admin, currentYear()).get("lines").size()).isEqualTo(200);
            assertThat(statistics.getPrepareStatementCount()).isLessThan(20);
        } finally {
            statistics.setStatisticsEnabled(enabled);
        }
    }
}
