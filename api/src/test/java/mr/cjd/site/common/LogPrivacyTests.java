package mr.cjd.site.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.json.JsonMapper;

/**
 * SPEC 012, FR-023 et SC-006 : les journaux (gardés 30 jours) ne contiennent aucune donnée personnelle ni aucun secret.
 * Chaque parcours sensible est joué avec des valeurs sentinelles, journalisation de l'application en DEBUG (plus bavarde
 * que la production) ; aucune ligne capturée ne doit les contenir. Les parcours d'erreur (message refusé, débit dépassé,
 * lien déjà utilisé, invitation) sont joués aussi : une exception journalisée ne doit pas recopier la saisie.
 * {@link LogPrivacyProductionTests} rejoue le tout sous le profil {@code prod}, au format JSON (ECS) réellement envoyé à journald.
 */
@ExtendWith(OutputCaptureExtension.class)
@TestPropertySource(properties = {"cjd.preview.secret=" + LogPrivacyTests.PREVIEW_SECRET, "logging.level.mr.cjd=DEBUG"})
class LogPrivacyTests extends AuthIntegrationTest {

    static final String PREVIEW_SECRET = "SentinelleCleApercu-0123456789-abcdefghij";
    private static final String NAME = "Sentinellenom Xyzzy";
    private static final String PHONE = "+222 47 11 08 15";
    private static final String TEXT =
            "Texte sentinelle plugh : les cours de vacances sont-ils ouverts aux élèves de 5AF ?";
    private static final String PASSWORD = "MotDePasseSentinelle-42";
    private static final String INVITED_NAME = "Invitenom Quuxly";
    private static final java.util.concurrent.atomic.AtomicInteger IP = new java.util.concurrent.atomic.AtomicInteger();

    /** Adresse IP propre à chaque appel de test : le débit par IP n'est pas partagé avec les autres classes. */
    private static String ip() {
        return "203.0.113." + (100 + IP.incrementAndGet());
    }

    private static String message(String contact) {
        var body = new LinkedHashMap<String, String>();
        body.put("name", NAME);
        body.put("contact", contact);
        body.put("profile", "PARENT_OR_STUDENT");
        body.put("text", TEXT);
        body.put("language", "FR");
        return JsonMapper.builder().build().writeValueAsString(body);
    }

    @Test
    @DisplayName(
            "FR-023 : messages, liens de connexion, mots de passe, cookie de session et clé d'aperçu absents des journaux")
    void logsContainNoPersonalDataNorSecret(CapturedOutput output) {
        // Messages de contact : adresse puis téléphone.
        var email = "sentinelle.contact@exemple.test";
        var visitorIp = ip();
        var visitor = browser().fromIp(visitorIp);
        assertThat(visitor.post("/api/public/messages", message(email)).status())
                .isEqualTo(201);
        assertThat(visitor.post("/api/public/messages", message(PHONE)).status())
                .isEqualTo(201);
        // Erreurs : message refusé (texte trop long : 422), puis débit dépassé (3 envois par heure et par IP).
        assertThat(visitor.post("/api/public/messages", message(email).replace(TEXT, TEXT.repeat(30)))
                        .status())
                .isEqualTo(422);
        // Au-delà de la limite, l'envoi est ignoré en silence (201, rien n'est appris au robot) et seul un
        // avertissement, avec l'IP tronquée, est journalisé.
        for (int i = 0; i < 3; i++) {
            assertThat(visitor.post("/api/public/messages", message(email + i)).status())
                    .isEqualTo(201);
        }
        assertThat(output.getAll()).contains("limite d'envois atteinte");

        // Lien de connexion : demande puis ouverture (le jeton du lien ne doit jamais apparaître).
        var member = address();
        createUser(member, "ADMIN", "ACTIVE");
        var browser = browser();
        connect(browser, member);
        var linkToken = mailpit.token(mailpit.messagesFor(member).get(0));
        var sessionCookie = browser.cookie("SESSION");
        assertThat(sessionCookie).isNotBlank();
        // Requête authentifiée par le cookie de session.
        assertThat(browser.get("/api/auth/me").status()).isEqualTo(200);
        // Erreurs : lien déjà utilisé ; demande de lien pour une adresse inconnue (réponse identique, rien de
        // journalisé).
        assertThat(browser().post("/api/auth/link/" + linkToken, "{}").status()).isGreaterThanOrEqualTo(400);
        var unknown = "inconnu.sentinelle@exemple.test";
        assertThat(browser().post("/api/auth/link", json("email", unknown)).status())
                .isEqualTo(202);

        // Invitation d'un membre par un administrateur (nom et adresse saisis).
        var admin = openSession("ADMIN");
        var invited = "invite.sentinelle@exemple.test";
        assertThat(admin.browser()
                        .post("/api/admin/users", invitation(INVITED_NAME, invited, "EDITOR"))
                        .status())
                .isEqualTo(201);

        // Mot de passe : connexion réussie puis échouée.
        var withPassword = address();
        createUser(withPassword, "EDITOR", "ACTIVE");
        definePassword(withPassword, PASSWORD);
        assertThat(browser()
                        .post("/api/auth/login", identifiers(withPassword, PASSWORD))
                        .status())
                .isEqualTo(200);
        assertThat(browser()
                        .post("/api/auth/login", identifiers(withPassword, PASSWORD + "-faux"))
                        .status())
                .isEqualTo(401);

        var logs = output.getAll();
        assertThat(logs)
                .as("journaux sans donnée personnelle ni secret")
                .doesNotContain(NAME)
                .doesNotContain(email)
                .doesNotContain(PHONE)
                .doesNotContain("plugh")
                .doesNotContain(linkToken)
                .doesNotContain(sessionCookie)
                .doesNotContain(PASSWORD)
                .doesNotContain(PREVIEW_SECRET)
                .doesNotContain(unknown)
                .doesNotContain(invited)
                .doesNotContain(INVITED_NAME)
                .doesNotContain("sentinelle.contact@")
                .doesNotContain(visitorIp); // adresse IP tronquée seulement
    }
}
