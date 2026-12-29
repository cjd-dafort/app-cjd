package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.http.HttpStatus;

/** US2.1, US2.3, US2.5, FR-004, FR-015 : subventions, chiffres, clôture, suppression. */
class GrantTests extends ReportsIntegrationTest {

    @Autowired
    private CacheManager cacheManager;

    @Test
    void figuresFollowAllocatedValidatedTransactions() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 1_000_000);
        var grant = grant(treasurer(), "Bailleur X", 500_000);
        var id = grant.get("id").asString();
        assertThat(grant.get("status").asString()).isEqualTo("GRANTED");
        assertThat(grant.get("spentShare").asInt()).isZero();
        assertThat(grant.get("toReceive").asLong()).isEqualTo(500_000);

        expected(allocate(treasurer(), incomeOn(admin, cash, day(1), 150_000, DONATION), id, null), HttpStatus.OK);
        expected(allocate(treasurer(), incomeOn(admin, cash, day(2), 100_000, DONATION), id, null), HttpStatus.OK);
        expected(allocate(treasurer(), expenseOn(admin, cash, day(3), 80_000, COURSES), id, null), HttpStatus.OK);
        // Une dépense à valider rattachée ne compte pas.
        expected(
                allocate(treasurer(), pendingExpenseOn(treasurer(), cash, day(4), 9_000, COURSES), id, null),
                HttpStatus.OK);

        var figures = getJson(treasurer(), GRANTS + "/" + id);
        assertThat(figures.get("received").asLong()).isEqualTo(250_000);
        assertThat(figures.get("spent").asLong()).isEqualTo(80_000);
        assertThat(figures.get("spentShare").asInt()).isEqualTo(32);
        assertThat(figures.get("remaining").asLong()).isEqualTo(170_000);
        assertThat(figures.get("toReceive").asLong()).isEqualTo(250_000);
        assertThat(figures.get("overrun").asLong()).isZero();
        assertThat(figures.get("allocationCount").asInt()).isEqualTo(4);
        assertThat(auditActions()).contains("grant.created", "cash.transaction.allocated");
    }

    @Test
    void overrunAndNegativeRemaining() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 1_000_000);
        var id = grant(treasurer(), "Bailleur Y", 10_000).get("id").asString();
        allocate(treasurer(), incomeOn(admin, cash, day(1), 5_000, DONATION), id, null);
        allocate(treasurer(), expenseOn(admin, cash, day(2), 12_000, COURSES), id, null);
        var figures = getJson(admin, GRANTS + "/" + id);
        assertThat(figures.get("remaining").asLong()).isEqualTo(-7_000);
        assertThat(figures.get("overrun").asLong()).isEqualTo(2_000);
        assertThat(figures.get("receivedOverrun").asLong()).isEqualTo(7_000);
        assertThat(figures.get("spentShare").asInt()).isEqualTo(240);
    }

    @Test
    @DisplayName("015.1 US1-1 : la subvention créée porte toutes les valeurs saisies")
    void createdGrantCarriesEveryEnteredValue() {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("funder", " Bailleur  libre ");
        fields.put("title", "Cours du soir");
        fields.put("titleAr", " دروس مسائية ");
        fields.put("grantedAmount", 500_000);
        fields.put("startDate", "2026-09-01");
        fields.put("endDate", "2027-08-31");
        fields.put("status", "ONGOING");
        var created = json(expected(treasurer().post(GRANTS, body(fields)), HttpStatus.CREATED));

        var read = getJson(treasurer(), GRANTS + "/" + created.get("id").asString());
        assertThat(read).isEqualTo(created);
        assertThat(read.get("funder").asString()).isEqualTo("Bailleur libre");
        assertThat(read.get("title").asString()).isEqualTo("Cours du soir");
        assertThat(read.get("titleAr").asString()).isEqualTo("دروس مسائية");
        assertThat(read.get("grantedAmount").asLong()).isEqualTo(500_000);
        assertThat(read.get("startDate").asString()).isEqualTo("2026-09-01");
        assertThat(read.get("endDate").asString()).isEqualTo("2027-08-31");
        assertThat(read.get("status").asString()).isEqualTo("ONGOING");
        assertThat(read.get("partnerId").isNull()).isTrue();
        assertThat(read.get("partnerName").isNull()).isTrue();
        assertThat(read.get("hasAgreement").asBoolean()).isFalse();
        assertThat(journal("grant.created"))
                .containsExactly("Bailleur libre · Cours du soir · 500 000 MRU · دروس مسائية · En cours");
    }

    @Test
    @DisplayName("015.1 US1-2, R-02 : un partenaire visible impose son nom ; masqué ou supprimé, le nom reste")
    void partnerNameBecomesTheFunder() {
        var admin = openSession("ADMIN").browser();
        var partner = partner(admin, "Fondation d'essai");
        var fields = grantFields(grant(treasurer(), "Modèle", 1_000));
        fields.put("funder", "Nom ignoré");
        fields.put("partnerId", partner);
        var created = json(expected(treasurer().post(GRANTS, JSON.writeValueAsString(fields)), HttpStatus.CREATED));
        assertThat(created.get("funder").asString()).isEqualTo("Fondation d'essai");
        assertThat(created.get("partnerName").asString()).isEqualTo("Fondation d'essai");

        jdbc.update("update partner set visible = false, name = 'Nouveau nom' where id = ?", partner);
        cacheManager.getCacheNames().forEach(name -> cacheManager.getCache(name).clear());
        var kept = updateGrant(treasurer(), created, Map.of("title", "Autre objet", "funder", "Nom ignoré"));
        assertThat(kept.get("funder").asString()).isEqualTo("Fondation d'essai");
        assertThat(kept.get("partnerName").asString()).isEqualTo("Nouveau nom");
        assertThat(kept.get("partnerId").asString()).isEqualTo(partner.toString());

        jdbc.update("delete from partner where id = ?", partner);
        var orphan = getJson(treasurer(), GRANTS + "/" + created.get("id").asString());
        assertThat(orphan.get("funder").asString()).isEqualTo("Fondation d'essai");
        assertThat(orphan.get("partnerId").isNull()).isTrue();
        assertThat(orphan.get("partnerName").isNull()).isTrue();
    }

    @Test
    @DisplayName("015.1 US1-3 : chaque erreur est rendue sur son champ et rien n'est créé")
    void everyInvalidFieldIsReportedAtOnce() {
        var refused = expected(
                treasurer().post(GRANTS, "{\"titleAr\":\"" + "د".repeat(141) + "\",\"status\":\"AUTRE\"}"),
                HttpStatus.BAD_REQUEST);
        assertThat(json(refused).get("errors"))
                .extracting(e -> e.get("field").asString())
                .containsExactlyInAnyOrder(
                        "funder", "title", "titleAr", "grantedAmount", "startDate", "endDate", "status");
        assertThat(jdbc.queryForObject("select count(*) from grant_funding", Integer.class))
                .isZero();
    }

    @Test
    @DisplayName("015.1 US1-4 : modification, journal avec objet arabe et statut")
    void updateIsLoggedWithArabicTitleAndStatus() {
        var grant = grant(treasurer(), "Bailleur Z", 1_000);
        var updated = updateGrant(treasurer(), grant, Map.of("titleAr", "دعم", "status", "ONGOING"));
        assertThat(updated.get("titleAr").asString()).isEqualTo("دعم");
        assertThat(updated.get("status").asString()).isEqualTo("ONGOING");
        assertThat(journal("grant.updated"))
                .singleElement()
                .asString()
                .endsWith("objet (arabe) : (vide) → دعم ; statut : accordée → en cours");
    }

    @Test
    @DisplayName("015.1 : statut absent à la modification, statut inchangé")
    void missingStatusKeepsTheCurrentOne() {
        var grant = grant(treasurer(), "Bailleur Z", 1_000);
        for (var status : List.of("GRANTED", "ONGOING", "CLOSED")) {
            var current = changeStatus(treasurer(), grant.get("id").asString(), status);
            var fields = grantFields(current);
            fields.remove("status");
            var kept = json(expected(
                    treasurer().put(GRANTS + "/" + grant.get("id").asString(), JSON.writeValueAsString(fields)),
                    HttpStatus.OK));
            assertThat(kept.get("status").asString()).isEqualTo(status);
        }
    }

    @Test
    @DisplayName("015.1 FR-004 : toutes les transitions de statut ; la base ne garde que les valeurs de N-1")
    void everyStatusTransitionIsAllowed() {
        var id = grant(treasurer(), "Bailleur Z", 1_000).get("id").asString();
        for (var from : List.of("GRANTED", "ONGOING", "CLOSED")) {
            for (var to : List.of("GRANTED", "ONGOING", "CLOSED")) {
                changeStatus(treasurer(), id, from);
                assertThat(changeStatus(treasurer(), id, to).get("status").asString())
                        .as(from + " → " + to)
                        .isEqualTo(to);
                assertThat(jdbc.queryForObject("select status from grant_funding", String.class))
                        .isEqualTo(to.equals("CLOSED") ? "CLOSED" : "ONGOING");
            }
        }
    }

    @Test
    @DisplayName("015.1 FR-004 : la liste par défaut réunit « Accordée » et « En cours »")
    void defaultListGathersGrantedAndOngoing() {
        grant(treasurer(), "Accordée", 1_000);
        var ongoing = grant(treasurer(), "En cours", 1_000).get("id").asString();
        var closed = grant(treasurer(), "Clôturée", 1_000).get("id").asString();
        changeStatus(treasurer(), ongoing, "ONGOING");
        changeStatus(treasurer(), closed, "CLOSED");
        assertThat(getJson(treasurer(), GRANTS))
                .extracting(g -> g.get("status").asString())
                .containsExactlyInAnyOrder("GRANTED", "ONGOING");
        assertThat(getJson(treasurer(), GRANTS + "?status=ONGOING")).hasSize(2);
        assertThat(getJson(treasurer(), GRANTS + "?status=CLOSED"))
                .singleElement()
                .satisfies(g -> assertThat(g.get("id").asString()).isEqualTo(closed));
        assertThat(getJson(treasurer(), GRANTS + "?status=ALL")).hasSize(3);
        expected(treasurer().get(GRANTS + "?status=AUTRE"), HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("015.1 : clôturer et rouvrir par le statut gardent les traces des anciens boutons")
    void closingAndReopeningKeepTheirOwnTrace() {
        var id = grant(treasurer(), "Bailleur Z", 1_000).get("id").asString();
        changeStatus(treasurer(), id, "ONGOING");
        var closed = changeStatus(treasurer(), id, "CLOSED");
        assertThat(journal("grant.closed")).singleElement().asString().endsWith("statut : en cours → clôturée");
        assertThat(journal("grant.updated")).hasSize(1);

        updateGrant(treasurer(), closed, Map.of("status", "ONGOING", "grantedAmount", 2_000));
        assertThat(journal("grant.reopened")).singleElement().asString().endsWith("statut : clôturée → en cours");
        assertThat(journal("grant.updated")).last().asString().endsWith("montant accordé : 1 000 MRU → 2 000 MRU");
        for (var removed : List.of("/close", "/reopen")) {
            assertThat(treasurer().post(GRANTS + "/" + id + removed, "{}").status())
                    .isEqualTo(404);
        }
    }

    @Test
    void deleteOnlyWithoutAllocation() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 1_000_000);
        var used = grant(treasurer(), "Bailleur A", 1_000);
        allocate(
                treasurer(),
                incomeOn(admin, cash, day(1), 500, DONATION),
                used.get("id").asString(),
                null);
        var refused = expected(
                treasurer()
                        .call(
                                "DELETE",
                                GRANTS + "/" + used.get("id").asString() + "?version="
                                        + used.get("version").asInt(),
                                ""),
                HttpStatus.CONFLICT);
        assertThat(refused.body()).contains("Clôturez la subvention");
        var free = grant(treasurer(), "Bailleur B", 1_000);
        expected(
                treasurer()
                        .call(
                                "DELETE",
                                GRANTS + "/" + free.get("id").asString() + "?version="
                                        + free.get("version").asInt(),
                                ""),
                HttpStatus.NO_CONTENT);
        expected(admin.get(GRANTS + "/" + free.get("id").asString()), HttpStatus.NOT_FOUND);
        assertThat(journal("grant.deleted")).singleElement().asString().endsWith(" · Accordée");
    }

    @Test
    void validationAndVersions() {
        var grant = grant(treasurer(), "Bailleur C", 1_000);
        var id = grant.get("id").asString();
        Map<String, Object> base = new LinkedHashMap<>();
        base.put("funder", "Bailleur C");
        base.put("title", "Intitulé");
        base.put("grantedAmount", 1_000);
        base.put("startDate", "2026-09-01");
        base.put("endDate", "2027-08-31");
        for (var invalid : List.of(
                with(base, "funder", " "),
                with(base, "funder", "x".repeat(101)),
                with(base, "title", "x".repeat(141)),
                with(base, "grantedAmount", 0),
                with(base, "grantedAmount", 10.5),
                with(base, "endDate", "2026-08-31"),
                with(base, "agreementReference", "x".repeat(101)))) {
            expected(treasurer().post(GRANTS, body(invalid)), HttpStatus.BAD_REQUEST);
        }
        expected(treasurer().put(GRANTS + "/" + id, body(base)), HttpStatus.BAD_REQUEST);
        expected(treasurer().put(GRANTS + "/" + id, body(with(base, "version", 42))), HttpStatus.CONFLICT);
        var updated = json(expected(
                treasurer()
                        .put(
                                GRANTS + "/" + id,
                                body(with(base, "version", grant.get("version").asInt()))),
                HttpStatus.OK));
        assertThat(updated.get("title").asString()).isEqualTo("Intitulé");
        assertThat(updated.get("agreementReference").isNull()).isTrue();
    }

    @Test
    void journalShowsChangedValues() {
        var grant = grant(treasurer(), "Bailleur C", 1_000);
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("funder", "Bailleur C");
        fields.put("title", grant.get("title").asString());
        fields.put("grantedAmount", 8_500);
        fields.put("startDate", grant.get("startDate").asString());
        fields.put("endDate", grant.get("endDate").asString());
        fields.put("agreementReference", "CONV-7");
        fields.put("version", grant.get("version").asInt());
        expected(treasurer().put(GRANTS + "/" + grant.get("id").asString(), body(fields)), HttpStatus.OK);

        var name = "Bailleur C · " + grant.get("title").asString();
        assertThat(journal("grant.created")).containsExactly(name + " · 1 000 MRU · Accordée");
        assertThat(journal("grant.updated"))
                .singleElement()
                .asString()
                .startsWith(name + " | montant accordé : 1 000 MRU → 8 500 MRU")
                .contains("→ CONV-7");
    }
}
