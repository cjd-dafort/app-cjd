package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.CjdApplication;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * SPEC 024, T018 (US2-3, SC-003) : en recette, le lien magique d'un compte créé par {@code create-admin} n'atteint
 * aucune vraie boîte : il est capturé par Mailpit.
 *
 * <p>L'API tourne sous le profil {@code staging} avec les réglages SMTP de {@code infra/compose.staging.yml}
 * ({@code mailpit:1025}, sans authentification ni STARTTLS, expéditeur {@code staging@localhost}, liens vers
 * {@code recette.<domaine>}). Le passage de Mailpit derrière Caddy ({@code /mailpit/}) est vérifié à part par
 * {@code infra/tests/staging-http.sh} : les deux tests couvrent la chaîne sans construire toute la pile.
 */
@ActiveProfiles("staging")
class StagingMailCaptureTests extends AuthIntegrationTest {

    private static final String STAGING_ADMIN_URL = "https://recette.cjd.example.test/admin";

    /** Clé d'aperçu obligatoire sous staging (API et commandes) : valeur de test, jamais une vraie clé. */
    private static final String TEST_PREVIEW_SECRET =
            "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    @DynamicPropertySource
    static void staging(DynamicPropertyRegistry registry) {
        // Valeurs de compose.staging.yml (CJD_SMTP_AUTH, CJD_SMTP_STARTTLS, CJD_SENDER, CJD_ADMIN_URL).
        registry.add("spring.mail.properties.mail.smtp.auth", () -> "false");
        registry.add("spring.mail.properties.mail.smtp.starttls.enable", () -> "false");
        registry.add("cjd.sender", () -> "staging@localhost");
        registry.add("cjd.admin-url", () -> STAGING_ADMIN_URL);
        registry.add("cjd.preview.secret", () -> TEST_PREVIEW_SECRET);
    }

    @Test
    @DisplayName("US2-3 : le lien magique d'un compte create-admin arrive dans Mailpit, vers l'adresse de recette")
    void magicLinkOfCreatedAdminIsCapturedByMailpit() {
        var email = address();
        assertThat(createAdmin(email)).isZero();

        var response = browser().post("/api/auth/link", json("email", email));

        assertThat(response.status()).isEqualTo(202);
        var id = mailpit.wait(email, 1).get(0);
        assertThat(mailpit.content(id)).contains(STAGING_ADMIN_URL + "/login/link/");
    }

    /** Comme le script de déploiement : {@code docker compose run --rm api create-admin <email>}, profil staging. */
    private static int createAdmin(String email) {
        List<String> args = new ArrayList<>(List.of("create-admin", email));
        args.add("--spring.profiles.active=staging");
        args.add("--cjd.preview.secret=" + TEST_PREVIEW_SECRET);
        args.add("--spring.datasource.url=" + POSTGRES.getJdbcUrl());
        args.add("--spring.datasource.username=" + POSTGRES.getUsername());
        args.add("--spring.datasource.password=" + POSTGRES.getPassword());
        return CjdApplication.runCommand(args.toArray(String[]::new));
    }
}
