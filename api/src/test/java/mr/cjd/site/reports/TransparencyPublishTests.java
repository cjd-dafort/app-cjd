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
        incomeOn(admin, cash, day(1), 30_000, DONATION);
        incomeOn(admin, cash, day(2), 10_000, DONATION);
        expenseOn(admin, cash, day(3), 9_000, COURSES);
        expenseOn(admin, cash, day(4), 3_000, TRANSPORT);
        int year = currentYear().start();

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
                .contains("\"donationCount\":2");
        assertThat(auditActions()).contains("transparency.published");

        // US6.7 : une nouvelle opération ne change pas la copie publiée ; l'écran le signale.
        expenseOn(admin, cash, day(5), 1_000, COURSES);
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
        int year = currentYear().start();
        editor(admin, year);
        var reply = expected(publish(admin, year), HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(reply.body()).contains("EMPTY_YEAR");
    }

    @Test
    void concurrentPublicationsOnlyOneWins() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 1_000, DONATION);
        int year = currentYear().start();
        int version = editor(admin, year).get("draft").get("version").asInt();
        var body = "{\"version\":" + version + "}";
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
                incomeOn(admin, cash, day(1), 20_000, DONATION),
                first.get("id").asString(),
                null);
        allocate(
                treasurer(),
                incomeOn(admin, cash, day(2), 10_000, DONATION),
                second.get("id").asString(),
                null);
        allocate(
                treasurer(),
                incomeOn(admin, cash, day(3), 5_000, DONATION),
                other.get("id").asString(),
                null);
        // Une dépense rattachée ne fait pas d'un bailleur un financeur.
        allocate(
                treasurer(),
                expenseOn(admin, cash, day(4), 1_000, COURSES),
                unpaid.get("id").asString(),
                null);
        int year = currentYear().start();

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
    }

    @Test
    void nonPositiveResultUsesRemainingNoneText() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 10_000);
        incomeOn(admin, cash, day(1), 1_000, DONATION);
        expenseOn(admin, cash, day(2), 3_000, COURSES);
        int year = currentYear().start();
        expected(publish(admin, year), HttpStatus.OK);
        var view = json(expected(browser().get("/api/public/transparency?lang=fr"), HttpStatus.OK));
        assertThat(view.get("remaining").asLong()).isEqualTo(-2_000);
        assertThat(view.get("texts").get("remainingNone").asString()).contains("aucun montant ne reste disponible");
    }
}
