package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4 : l'état de l'accroche — brouillon, publié, modifications non publiées, auteur et date (FR-010). */
class HeroStateTests extends HeroIntegrationTest {

    @Test
    void placeholderWhileNeverPublished() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(admin, publishableInput());

        // US4-7 : jamais publiée → l'écran en tire « le site affiche encore des repères ».
        assertThat(json(readAdmin(admin)).get("publishedAt").isNull()).isTrue();

        expected(publish(admin, version), HttpStatus.OK);
        assertThat(json(readAdmin(admin)).get("publishedAt").isNull()).isFalse();
    }

    @Test
    void draft() {
        var admin = openSession("ADMIN").browser();

        assertThat(json(readAdmin(admin)).get("status").asText()).isEqualTo("DRAFT");
        saveAndReadVersion(admin, publishableInput());
        assertThat(json(readAdmin(admin)).get("status").asText()).isEqualTo("DRAFT"); // US4-1 : jamais publiée
    }

    @Test
    void published() {
        var admin = openSession("ADMIN").browser();
        expected(publish(admin, saveAndReadVersion(admin, publishableInput())), HttpStatus.OK);

        assertThat(json(readAdmin(admin)).get("status").asText()).isEqualTo("PUBLISHED"); // US4-2
    }

    @Test
    void unpublishedChanges() {
        var admin = openSession("ADMIN").browser();
        var input = publishableInput();
        expected(publish(admin, saveAndReadVersion(admin, input)), HttpStatus.OK);

        saveAndReadVersion(admin, input.button1("Soutenir le club", "ادعم النادي"));

        assertThat(json(readAdmin(admin)).get("status").asText()).isEqualTo("PUBLISHED_MODIFIED"); // US4-3
    }

    @Test
    void backToIdentical() {
        var admin = openSession("ADMIN").browser();
        var input = publishableInput();
        expected(publish(admin, saveAndReadVersion(admin, input)), HttpStatus.OK);
        saveAndReadVersion(admin, input.button1("Soutenir le club", "ادعم النادي"));

        // On remet exactement la version publiée : plus de différence, donc « Publié ».
        saveAndReadVersion(admin, input.button1("Faire un don", "تبرّع الآن"));

        assertThat(json(readAdmin(admin)).get("status").asText()).isEqualTo("PUBLISHED");
    }

    @Test
    void authorAndDate() {
        var session = openSession("ADMIN");
        var admin = session.browser();
        var version = saveAndReadVersion(admin, publishableInput());

        var saved = json(readAdmin(admin));
        // US4-4 : le nom d'affichage, jamais l'adresse e-mail.
        assertThat(saved.get("updatedBy").asText()).isEqualTo("Membre de test");
        assertThat(saved.toString()).doesNotContain(session.email()).doesNotContain("@");
        assertThat(saved.get("updatedAt").asText()).isNotBlank();
        assertThat(saved.get("publishedBy").isNull()).isTrue();
        assertThat(saved.get("publishedAt").isNull()).isTrue();

        expected(publish(admin, version), HttpStatus.OK);
        var published = json(readAdmin(admin));
        assertThat(published.get("publishedBy").asText()).isEqualTo("Membre de test");
        assertThat(published.get("publishedAt").asText()).isNotBlank();
    }

    @Test
    void effectiveWorkingVersion() {
        var admin = openSession("ADMIN").browser();
        var input = publishableInput();
        expected(publish(admin, saveAndReadVersion(admin, input)), HttpStatus.OK);

        // Sans brouillon : la version publiée.
        assertThat(json(readAdmin(admin))
                        .get("working")
                        .get("button1")
                        .get("fr")
                        .asText())
                .isEqualTo("Faire un don");

        // Avec un brouillon : le brouillon, alors que le site garde la version publiée.
        saveAndReadVersion(admin, input.button1("Soutenir le club", "ادعم النادي"));
        assertThat(json(readAdmin(admin))
                        .get("working")
                        .get("button1")
                        .get("fr")
                        .asText())
                .isEqualTo("Soutenir le club");
        assertThat(json(readPublic("fr")).get("button1").asText()).isEqualTo("Faire un don");
    }
}
