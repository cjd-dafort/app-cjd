package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.node.ArrayNode;

/** US6.5 à US6.9, US6.11 : publication figée, chiffres modifiés, arabe incomplet, dépublication, bailleurs. */
class TransparencyPublishTests extends ReportsIntegrationTest {

    @Test
    void publishFreezesFiguresAndFlagsLaterChanges() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, closedDay(1), 30_000, DONATION);
        incomeOn(admin, cash, closedDay(2), 10_000, DONATION);
        expenseOn(admin, cash, closedDay(3), 9_000, COURSES);
        expenseOn(admin, cash, closedDay(4), 3_000, TRANSPORT);
        int year = closedYear();

        var published = json(expected(publish(admin, year), HttpStatus.OK));
        assertThat(published.get("status").get("status").asString()).isEqualTo("PUBLISHED");
        assertThat(published.get("status").get("onSite").asBoolean()).isTrue();
        // Arabe incomplet : publiée en français seulement, le manque est signalé.
        assertThat(published.get("status").get("languages").toString()).isEqualTo("[\"fr\"]");
        assertThat(published.get("missing")).isNotEmpty();
        var frozen = jdbc.queryForObject(
                "select published::text from transparency_report where fiscal_year = ?", String.class, year);
        assertThat(frozen.replace(" ", ""))
                .contains("\"directShare\":100")
                .contains("\"remaining\":28000")
                // Deux dons : ni leur nombre ni leur total ne sont publiés (FR-001).
                .contains("\"donationCount\":0")
                .doesNotContain("\"Don\"");
        assertThat(auditActions()).contains("transparency.published");

        // US6.7 : une nouvelle opération ne change pas la copie publiée ; l'écran le signale.
        expenseOn(admin, cash, closedDay(5), 1_000, COURSES);
        assertThat(jdbc.queryForObject(
                        "select published::text from transparency_report where fiscal_year = ?", String.class, year))
                .isEqualTo(frozen);
        var status = getJson(admin, TRANSPARENCY).get(0);
        assertThat(status.get("figuresChanged").asBoolean()).isTrue();

        // Complétion de l'arabe et republication.
        expected(saveDraft(admin, year, ReportsIntegrationTest::completeArabic), HttpStatus.OK);
        assertThat(getJson(admin, TRANSPARENCY).get(0).get("status").asString()).isEqualTo("PUBLISHED_MODIFIED");
        var republished = json(expected(publish(admin, year), HttpStatus.OK));
        assertThat(republished.get("status").get("languages").toString()).isEqualTo("[\"fr\",\"ar\"]");
        assertThat(republished.get("status").get("figuresChanged").asBoolean()).isFalse();

        // US6.9 : dépublier garde le brouillon.
        var unpublished = json(expected(unpublish(admin, year), HttpStatus.OK));
        assertThat(unpublished.get("status").get("status").asString()).isEqualTo("DRAFT");
        assertThat(jdbc.queryForObject(
                        "select published is null from transparency_report where fiscal_year = ?", Boolean.class, year))
                .isTrue();
        assertThat(unpublished.get("draft").get("texts").get("ar").get("intro").asString())
                .isNotEmpty();
        assertThat(auditActions()).contains("transparency.unpublished");
    }

    @Test
    void emptyYearCannotBePublished() {
        var admin = openSession("ADMIN").browser();
        int year = closedYear();
        editor(admin, year);
        var reply = expected(publish(admin, year), HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(reply.body()).contains("EMPTY_YEAR");
    }

    @Test
    void concurrentPublicationsOnlyOneWins() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, closedDay(1), 1_000, DONATION);
        int year = closedYear();
        var body = publication(editor(admin, year));
        var a = CompletableFuture.supplyAsync(() -> admin.post(TRANSPARENCY + "/" + year + "/publish", body));
        var b = CompletableFuture.supplyAsync(() -> admin.post(TRANSPARENCY + "/" + year + "/publish", body));
        var statuses = java.util.List.of(a.join().status(), b.join().status());
        assertThat(statuses).containsExactlyInAnyOrder(200, 409);
    }

    @Test
    void fundersAreDedupedHideableWithPartnerLogo() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Banque", "BANK", 0);
        var partner = partner(admin, "AJDD");
        var first = grant(treasurer(), "AJDD", 100_000);
        var second = grant(treasurer(), "AJDD", 50_000);
        var other = grant(treasurer(), "UDDS", 80_000);
        var unpaid = grant(treasurer(), "Bailleur sans versement", 10_000);
        // Logo : la première subvention est liée au partenaire visible.
        jdbc.update(
                "update grant_funding set partner_id = ?::uuid where id = ?::uuid",
                partner.toString(),
                first.get("id").asString());
        allocate(
                treasurer(),
                incomeOn(admin, cash, closedDay(1), 20_000, DONATION),
                first.get("id").asString(),
                null);
        allocate(
                treasurer(),
                incomeOn(admin, cash, closedDay(2), 10_000, DONATION),
                second.get("id").asString(),
                null);
        allocate(
                treasurer(),
                incomeOn(admin, cash, closedDay(3), 5_000, DONATION),
                other.get("id").asString(),
                null);
        // Une dépense rattachée ne fait pas d'un bailleur un financeur.
        allocate(
                treasurer(),
                expenseOn(admin, cash, closedDay(4), 1_000, COURSES),
                unpaid.get("id").asString(),
                null);
        int year = closedYear();

        var computed = editor(admin, year).get("computed");
        var funders = computed.get("funders");
        assertThat(funders).hasSize(2);
        assertThat(funders.get(0).get("name").asString()).isEqualTo("AJDD");
        assertThat(funders.get(0).get("logoUrl").asString()).isNotBlank();
        assertThat(funders.get(1).get("name").asString()).isEqualTo("UDDS");
        assertThat(funders.get(1).get("logoUrl").isNull()).isTrue();
        // Trois dons de la catégorie « Don ».
        assertThat(computed.get("donationCount").asInt()).isEqualTo(3);

        expected(saveDraft(admin, year, d -> ((ArrayNode) d.get("hiddenFunders")).add("UDDS")), HttpStatus.OK);
        var editor = editor(admin, year);
        assertThat(editor.get("computed").get("funders")).hasSize(1);
        assertThat(editor.get("candidateFunders").toString()).contains("UDDS");

        // SPEC 015.2, US2-2 : le bailleur décoché n'est nulle part dans la version publiée, ni en FR ni en AR.
        expected(saveDraft(admin, year, ReportsIntegrationTest::completeArabic), HttpStatus.OK);
        expected(publish(admin, year), HttpStatus.OK);
        assertThat(frozen(year)).contains("AJDD").doesNotContain("UDDS");
        for (var lang : new String[] {"fr", "ar"}) {
            assertThat(expected(browser().get("/api/public/transparency?lang=" + lang), HttpStatus.OK)
                            .body())
                    .contains("AJDD")
                    .doesNotContain("UDDS");
        }
    }

    @Test
    void nonPositiveResultUsesRemainingNoneText() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 10_000);
        incomeOn(admin, cash, closedDay(1), 1_000, DONATION);
        expenseOn(admin, cash, closedDay(2), 3_000, COURSES);
        int year = closedYear();
        expected(publish(admin, year), HttpStatus.OK);
        var view = json(expected(browser().get("/api/public/transparency?lang=fr"), HttpStatus.OK));
        assertThat(view.get("remaining").asLong()).isEqualTo(-2_000);
        assertThat(view.get("texts").get("remainingNone").asString()).contains("aucun montant ne reste disponible");
    }

    // ---------------------------------------------------------------- SPEC 015.2

    @Test
    void openYearIsRefusedButStillUnpublishable() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 1_000, DONATION);
        int year = currentYear().start();
        var seen = editor(admin, year);
        assertThat(seen.get("status").get("closed").asBoolean()).isFalse();
        assertThat(expected(publish(admin, year, seen), HttpStatus.UNPROCESSABLE_CONTENT)
                        .body())
                .contains("YEAR_OPEN");
        assertThat(frozen(year)).isNull();

        // Publiée avant cette règle : elle reste en ligne et peut être retirée.
        incomeOn(admin, cash, closedDay(1), 1_000, DONATION);
        expected(publish(admin, closedYear()), HttpStatus.OK);
        jdbc.update(
                "update transparency_report set status = 'PUBLISHED', published = (select published from"
                        + " transparency_report where fiscal_year = ?) where fiscal_year = ?",
                closedYear(),
                year);
        expected(publish(admin, year), HttpStatus.UNPROCESSABLE_CONTENT);
        expected(unpublish(admin, year), HttpStatus.OK);
        assertThat(frozen(year)).isNull();
    }

    @Test
    void changedFiguresMustBeCheckedAgain() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, closedDay(1), 5_000, DONATION);
        int year = closedYear();
        var seen = editor(admin, year);
        assertThat(seen.get("status").get("closed").asBoolean()).isTrue();
        // La caisse change : la version du brouillon reste la même, les chiffres non.
        incomeOn(admin, cash, closedDay(2), 700, DONATION);
        assertThat(expected(publish(admin, year, seen), HttpStatus.CONFLICT).body())
                .contains("FIGURES_CHANGED");
        assertThat(expected(
                                admin.post(
                                        TRANSPARENCY + "/" + year + "/publish",
                                        "{\"version\":"
                                                + seen.get("draft")
                                                        .get("version")
                                                        .asInt() + "}"),
                                HttpStatus.CONFLICT)
                        .body())
                .contains("FIGURES_CHANGED");
        assertThat(frozen(year)).isNull();
        assertThat(auditActions()).doesNotContain("transparency.published");

        var published = json(expected(publish(admin, year), HttpStatus.OK));
        assertThat(published.get("computed").get("income").get("total").asLong())
                .isEqualTo(5_700);
        assertThat(json(browser().get("/api/public/transparency?lang=fr"))
                        .get("income")
                        .get("total")
                        .asLong())
                .isEqualTo(5_700);
    }

    @Test
    void missingFrenchTextsAreNamed() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, closedDay(1), 5_000, DONATION);
        int year = closedYear();
        expected(
                saveDraft(
                        admin,
                        year,
                        d -> ((tools.jackson.databind.node.ObjectNode)
                                        d.get("texts").get("fr"))
                                .put("intro", "")),
                HttpStatus.OK);
        assertThat(expected(publish(admin, year), HttpStatus.UNPROCESSABLE_CONTENT)
                        .body())
                .contains("FRENCH_INCOMPLETE")
                .contains("introduction")
                .doesNotContain("montant restant");
    }

    private String frozen(int year) {
        return jdbc.queryForObject(
                "select published::text from transparency_report where fiscal_year = ?", String.class, year);
    }

    /** FR-008 : auteur, exercice et langues, à la publication, à la republication et à la dépublication. */
    @Test
    void activityLogNamesAuthorYearAndLanguages() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, closedDay(1), 5_000, DONATION);
        int year = closedYear();
        expected(publish(admin, year), HttpStatus.OK);
        expected(saveDraft(admin, year, ReportsIntegrationTest::completeArabic), HttpStatus.OK);
        expected(publish(admin, year), HttpStatus.OK);
        expected(unpublish(admin, year), HttpStatus.OK);

        var lines = jdbc.queryForList(
                "select detail from audit_log where action in ('transparency.published', 'transparency.unpublished')"
                        + " and user_id is not null order by id",
                String.class);
        var label = "Exercice " + closedLabel();
        assertThat(lines)
                .containsExactly(
                        label + " · en français",
                        label + " · en français et en arabe",
                        label + " · en français et en arabe");
    }

    /** Aucune dépense : la part pour les élèves vaut 0, sans erreur. */
    @Test
    void yearWithoutExpensesPublishesZeroShare() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, closedDay(1), 5_000, DONATION);
        var published = json(expected(publish(admin, closedYear()), HttpStatus.OK));
        assertThat(published.get("computed").get("directShare").asInt()).isZero();
        assertThat(published.get("computed").get("expenses").get("total").asLong())
                .isZero();
    }

    /** FR-001 : un ou deux dons rejoignent « Autre », sans nombre ; à partir de trois, la ligne « Don » revient. */
    @Test
    void fewDonationsJoinOtherIncome() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, closedDay(1), 700, OTHER_INCOME);
        incomeOn(admin, cash, closedDay(1), 5_000, DONATION);
        int year = closedYear();
        assertGrouped(editor(admin, year), 5_700);

        incomeOn(admin, cash, closedDay(2), 4_000, DONATION);
        assertGrouped(editor(admin, year), 9_700);

        incomeOn(admin, cash, closedDay(3), 1_000, DONATION);
        var editor = editor(admin, year);
        assertThat(editor.get("donationsGrouped").asBoolean()).isFalse();
        assertThat(editor.get("computed").get("donationCount").asInt()).isEqualTo(3);
        var parts = editor.get("computed").get("income").get("parts");
        assertThat(parts).hasSize(2);
        assertThat(parts.get(0).get("labelFr").asString()).isEqualTo("Don");
        assertThat(parts.get(0).get("amount").asLong()).isEqualTo(10_000);
    }

    private static void assertGrouped(tools.jackson.databind.JsonNode editor, long amount) {
        assertThat(editor.get("donationsGrouped").asBoolean()).isTrue();
        var computed = editor.get("computed");
        assertThat(computed.get("donationCount").asInt()).isZero();
        assertThat(computed.get("income").get("total").asLong()).isEqualTo(amount);
        var parts = computed.get("income").get("parts");
        assertThat(parts).hasSize(1);
        assertThat(parts.get(0).get("labelFr").asString()).isEqualTo("Autre");
        assertThat(parts.get(0).get("labelAr").asString()).isEqualTo("أخرى");
        assertThat(parts.get(0).get("amount").asLong()).isEqualTo(amount);
    }

    /** « Autre » supprimée : la synthèse se calcule, se publie et se retire quand même. */
    @Test
    void fewDonationsWithoutOtherCategory() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, closedDay(1), 5_000, DONATION);
        var other = jdbc.queryForMap("select * from cash_category where id = ?", OTHER_INCOME);
        jdbc.update("delete from cash_category where id = ?", OTHER_INCOME);
        try {
            int year = closedYear();
            assertGrouped(editor(admin, year), 5_000);
            expected(publish(admin, year), HttpStatus.OK);
            expected(unpublish(admin, year), HttpStatus.OK);
        } finally {
            jdbc.update(
                    "insert into cash_category (" + String.join(", ", other.keySet()) + ") values ("
                            + String.join(", ", java.util.Collections.nCopies(other.size(), "?")) + ")",
                    other.values().toArray());
        }
    }
}
