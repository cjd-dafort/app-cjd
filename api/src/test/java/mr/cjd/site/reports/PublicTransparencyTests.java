package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-011, FR-016, US6.4 : API publique de la synthèse, cache, aperçu par jeton. */
class PublicTransparencyTests extends ReportsIntegrationTest {

    private static final String PUBLIC = "/api/public/transparency?lang=";

    @Test
    void notFoundWithoutPublicationOrLanguage() {
        expected(browser().get(PUBLIC + "fr"), HttpStatus.NOT_FOUND);
        expected(browser().get(PUBLIC + "en"), HttpStatus.BAD_REQUEST);
        expected(browser().get("/api/public/transparency"), HttpStatus.BAD_REQUEST);

        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 1_000, DONATION);
        expected(publish(admin, currentYear().start()), HttpStatus.OK);
        var fr = expected(browser().get(PUBLIC + "fr"), HttpStatus.OK);
        assertThat(fr.header("Cache-Control")).contains("max-age=60").contains("public");
        var view = json(fr);
        assertThat(view.get("label").asString()).isEqualTo(currentYear().label());
        assertThat(view.get("preview").asBoolean()).isFalse();
        assertThat(view.get("languages").toString()).isEqualTo("[\"fr\"]");
        assertThat(view.get("texts").get("intro").asString())
                .contains(currentYear().label())
                .doesNotContain("{");
        // Arabe incomplet : section masquée en arabe.
        expected(browser().get(PUBLIC + "ar"), HttpStatus.NOT_FOUND);
    }

    @Test
    void onlyMostRecentPublishedIsShown() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        int current = currentYear().start();
        // Exercice précédent : une recette datée de son dernier jour.
        var previous = new mr.cjd.site.cashbook.api.FiscalYear(current - 1);
        record(
                admin,
                with(
                        with(
                                income(cash, 1_000, "Recette ancienne"),
                                "date",
                                previous.lastDay().toString()),
                        "categoryId",
                        DONATION));
        incomeOn(admin, cash, day(1), 2_000, DONATION);
        expected(publish(admin, current - 1), HttpStatus.OK);
        assertThat(json(browser().get(PUBLIC + "fr")).get("year").asInt()).isEqualTo(current - 1);
        expected(publish(admin, current), HttpStatus.OK);
        assertThat(json(browser().get(PUBLIC + "fr")).get("year").asInt()).isEqualTo(current);
        var statuses = getJson(admin, TRANSPARENCY);
        assertThat(statuses.get(0).get("onSite").asBoolean()).isTrue();
        assertThat(statuses.get(1).get("onSite").asBoolean()).isFalse();
    }

    @Test
    void previewTokenServesComputedDraftWithoutCache() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 5_000, DONATION);
        int year = currentYear().start();
        editor(admin, year);
        var preview = json(expected(admin.post(TRANSPARENCY + "/" + year + "/preview", "{}"), HttpStatus.OK));
        var token = preview.get("token").asString();
        assertThat(preview.get("url").asString()).endsWith("/fr/transparence?preview=" + token);
        var reply = expected(browser().get(PUBLIC + "fr&preview=" + token), HttpStatus.OK);
        assertThat(reply.header("Cache-Control")).contains("no-store");
        assertThat(json(reply).get("preview").asBoolean()).isTrue();
        assertThat(json(reply).get("income").get("total").asLong()).isEqualTo(5_000);
        // Jeton invalide : version publiée (ici aucune).
        expected(browser().get(PUBLIC + "fr&preview=faux.jeton"), HttpStatus.NOT_FOUND);
    }
}
