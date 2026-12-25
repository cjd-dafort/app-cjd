package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US7 : « Qui sommes-nous » est modifiable par un administrateur et suit sur le site, sans repli d'une langue sur l'autre. */
class AboutTests extends AboutIntegrationTest {

    @Test
    void startsEmptyWithNoInventedContent() {
        var admin = openSession("ADMIN").browser();

        var body = json(admin.get("/api/admin/about"));

        assertThat(body.get("title").get("fr").isNull()).isTrue();
        assertThat(body.get("missions").size()).isZero();
        assertThat(publicAbout("fr").get("title").isNull()).isTrue();
        assertThat(publicAbout("ar").get("missions").size()).isZero();
    }

    @Test
    void adminSavesAndTheSiteFollowsInBothLanguages() {
        var admin = openSession("ADMIN").browser();

        expected(save(admin, filledInput()), HttpStatus.OK);

        var fr = publicAbout("fr");
        var ar = publicAbout("ar");
        assertThat(fr.get("title").asText()).isEqualTo("Une association d'étudiants.");
        assertThat(fr.get("vision").asText()).isEqualTo("Une jeunesse instruite.");
        assertThat(fr.get("actionArea").asText()).isEqualTo("Dafort");
        assertThat(texts(fr.get("missions")))
                .containsExactly("Lutter contre l'échec scolaire", "Promouvoir l'excellence");
        assertThat(ar.get("title").asText()).isEqualTo("جمعية طلابية.");
        assertThat(texts(ar.get("missions"))).containsExactly("مكافحة الرسوب", "تشجيع التميز");
    }

    @Test
    void emptyArabicIsNeverReplacedByFrench() {
        var admin = openSession("ADMIN").browser();

        expected(
                save(
                        admin,
                        input().title("Titre", null)
                                .vision("Vision", null)
                                .actionArea("Zone", null)
                                .mission("Mission un", "مهمة")
                                .mission("Mission deux", null)),
                HttpStatus.OK);

        var ar = publicAbout("ar");
        assertThat(ar.get("title").isNull()).isTrue();
        assertThat(ar.get("vision").isNull()).isTrue();
        assertThat(ar.get("actionArea").isNull()).isTrue();
        assertThat(texts(ar.get("missions"))).containsExactly("مهمة"); // la mission sans traduction est masquée
        assertThat(texts(publicAbout("fr").get("missions"))).containsExactly("Mission un", "Mission deux");
        assertThat(json(admin.get("/api/admin/about"))
                        .get("missingArabicFields")
                        .asInt())
                .isEqualTo(4); // titre, vision, zone d'action, mission deux
    }

    @Test
    void missionsKeepTheirOrderAndAreReplacedAsAWhole() {
        var admin = openSession("ADMIN").browser();
        expected(save(admin, input().mission("A", "ا").mission("B", "ب").mission("C", "ج")), HttpStatus.OK);
        expected(save(admin, input().mission("C", "ج").mission("A", "ا")), HttpStatus.OK);

        assertThat(texts(publicAbout("fr").get("missions"))).containsExactly("C", "A");
        assertThat(jdbc.queryForObject("select count(*) from about_mission", Integer.class))
                .isEqualTo(2);
        expected(save(admin, input()), HttpStatus.OK);
        assertThat(publicAbout("fr").get("missions").size()).isZero();
    }

    @Test
    void textsAreCleanedAndStoredAsPlainText() {
        var admin = openSession("ADMIN").browser();

        expected(save(admin, input().title("  <b>Titre</b>  \n  deux  ", null)), HttpStatus.OK);

        assertThat(publicAbout("fr").get("title").asText()).isEqualTo("<b>Titre</b> deux");
    }

    @Test
    void tooLongTextsControlAndBidiCharactersAreRefusedWithOneErrorPerField() {
        var admin = openSession("ADMIN").browser();

        var response = save(
                admin,
                input().title("x".repeat(91), "‮abc")
                        .presentation("x".repeat(401), null)
                        .vision("x".repeat(221), null)
                        .actionArea("x".repeat(81), null)
                        .mission("", "x")
                        .mission("x".repeat(81), null));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        var fields = new java.util.ArrayList<String>();
        json(response).get("errors").forEach(e -> fields.add(e.get("field").asText()));
        assertThat(fields)
                .contains(
                        "title.fr",
                        "title.ar",
                        "presentation.fr",
                        "vision.fr",
                        "actionArea.fr",
                        "missions[0].label.fr",
                        "missions[1].label.fr");
        assertThat(publicAbout("fr").get("title").isNull()).isTrue(); // atomique : rien d'enregistré
    }

    @Test
    void acceptsExactlyTheMaximumLengths() {
        var admin = openSession("ADMIN").browser();

        expected(
                save(
                        admin,
                        input().title("t".repeat(90), null)
                                .presentation("p".repeat(400), null)
                                .vision("v".repeat(220), null)
                                .actionArea("a".repeat(80), null)
                                .mission("m".repeat(80), null)),
                HttpStatus.OK);
    }

    @Test
    void refusesMoreThanEightMissions() {
        var admin = openSession("ADMIN").browser();
        var input = input();
        for (int i = 0; i < 9; i++) {
            input.mission("Mission " + i, null);
        }

        var response = save(admin, input);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body()).contains("8 missions au maximum");
        var eight = input();
        for (int i = 0; i < 8; i++) {
            eight.mission("Mission " + i, null);
        }
        expected(save(admin, eight), HttpStatus.OK);
    }

    @Test
    void staleVersionIsRefusedWithAuthorAndTime() {
        var admin = openSession("ADMIN").browser();
        expected(admin.put("/api/admin/about", filledInput().version(0).json()), HttpStatus.OK);

        var response = admin.put(
                "/api/admin/about",
                filledInput().title("Autre", null).version(0).json());

        expected(response, HttpStatus.CONFLICT);
        assertThat(json(response).get("updatedAt").asText()).isNotBlank();
        assertThat(publicAbout("fr").get("title").asText()).isEqualTo("Une association d'étudiants.");
    }

    @Test
    void everySaveIsLoggedWithoutTheText() {
        var admin = openSession("ADMIN").browser();

        expected(save(admin, filledInput()), HttpStatus.OK);

        assertThat(auditLogLabels("about.edited")).containsExactly("Qui sommes-nous : texte modifié");
        assertThat(journal("about.edited"))
                .singleElement()
                .asString()
                .startsWith("Textes de la section | titre (français) : (vide) → Une association d'étudiants.");
    }
}
