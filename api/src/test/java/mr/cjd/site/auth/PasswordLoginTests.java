package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Scénarios d'acceptation de la user story 2 : connexion par e-mail et mot de passe. */
class PasswordLoginTests extends AuthIntegrationTest {

    private static final String PASSWORD = "un-bon-mot-de-passe";

    private String accountWithPassword(String status) {
        var email = address();
        createUser(email, "EDITOR", status);
        definePassword(email, PASSWORD);
        return email;
    }

    @Test
    void correctCredentialsOpenSession() {
        var email = accountWithPassword("ACTIVE");
        var browser = browser();

        var response = browser.post("/api/auth/login", identifiers(email, PASSWORD));

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body()).contains("\"destination\":\"DASHBOARD\"").contains("\"hasPassword\":true");
        assertThat(browser.get("/api/auth/me").status()).isEqualTo(200);
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'LOGIN' and label = 'Connexion par mot de passe'",
                        Integer.class))
                .isEqualTo(1);
    }

    @Test
    void addressIsNormalizedAtLogin() {
        var email = accountWithPassword("ACTIVE");

        var response = browser().post("/api/auth/login", identifiers("  " + email.toUpperCase() + " ", PASSWORD));

        assertThat(response.status()).isEqualTo(200);
    }

    @Test
    void incorrectCredentialsGiveSingleMessage() {
        var connue = accountWithPassword("ACTIVE");
        var withoutPassword = address();
        createUser(withoutPassword, "EDITOR", "ACTIVE");

        var wrongPassword = browser().post("/api/auth/login", identifiers(connue, "mauvais-mot-de-passe"));
        var unknownAddress = browser().post("/api/auth/login", identifiers(address(), PASSWORD));
        var accountWithoutPassword = browser().post("/api/auth/login", identifiers(withoutPassword, PASSWORD));

        // US2.2 / FR-003 : même statut, même message, impossible de savoir lequel des deux est faux.
        for (var response : new TestHttpClient.Reply[] {wrongPassword, unknownAddress, accountWithoutPassword}) {
            assertThat(response.status()).isEqualTo(401);
            assertThat(response.body()).contains("E-mail ou mot de passe incorrect");
        }
        assertThat(unknownAddress.body()).isEqualTo(wrongPassword.body());
        assertThat(accountWithoutPassword.body()).isEqualTo(wrongPassword.body());
    }

    @Test
    void invitedOrDisabledAccountCannotLogInWithPassword() {
        var invited = accountWithPassword("INVITED");
        var disabled = accountWithPassword("DISABLED");

        assertThat(browser()
                        .post("/api/auth/login", identifiers(invited, PASSWORD))
                        .status())
                .isEqualTo(401);
        assertThat(browser()
                        .post("/api/auth/login", identifiers(disabled, PASSWORD))
                        .status())
                .isEqualTo(401);
    }

    @Test
    void fiveFailuresBlockLoginForFifteenMinutesPerAddress() {
        var email = accountWithPassword("ACTIVE");
        var browser = browser();
        for (int i = 0; i < 5; i++) {
            assertThat(browser.post("/api/auth/login", identifiers(email, "mauvais-" + i))
                            .status())
                    .isEqualTo(401);
        }

        // Même avec le bon mot de passe, la 6ᵉ tentative est refusée (US2.3).
        var refusal = browser.post("/api/auth/login", identifiers(email, PASSWORD));
        assertThat(refusal.status()).isEqualTo(429);
        assertThat(Long.parseLong(refusal.header("Retry-After"))).isBetween(1L, 900L);
    }

    @Test
    void fiveFailuresFromSameIpAlsoBlockAnotherAddress() {
        var browser = browser();
        for (int i = 0; i < 5; i++) {
            browser.post("/api/auth/login", identifiers(address(), "mauvais-" + i));
        }
        var other = accountWithPassword("ACTIVE");

        assertThat(browser.post("/api/auth/login", identifiers(other, PASSWORD)).status())
                .isEqualTo(429);
    }

    @Test
    void emptyFieldsGiveValidationError() {
        var response = browser().post("/api/auth/login", identifiers("", ""));
        assertThat(response.status()).isEqualTo(400);
        assertThat(response.body()).contains("Saisissez votre mot de passe");
    }

    @Test
    void limiterSeesVisitorAddressBehindProxyNotProxyAddress() {
        // En production, l'API ne voit que Caddy : sans lecture de X-Forwarded-For, tous les visiteurs partageraient
        // le même compteur « IP » et une seule personne pourrait bloquer la connexion de tout le monde.
        var member = accountWithPassword("ACTIVE");
        var attacker = browser().fromIp("203.0.113.10");
        for (int i = 0; i < 5; i++) {
            assertThat(attacker.post("/api/auth/login", identifiers(address(), "mauvais-" + i))
                            .status())
                    .isEqualTo(401);
        }
        assertThat(attacker.post("/api/auth/login", identifiers(address(), "encore"))
                        .status())
                .isEqualTo(429);

        var otherVisitor = browser().fromIp("203.0.113.20");
        assertThat(otherVisitor
                        .post("/api/auth/login", identifiers(member, PASSWORD))
                        .status())
                .as("un autre visiteur n'est pas bloqué par l'attaquant")
                .isEqualTo(200);
    }

    @Test
    void loginRecordsMethodAndDeviceWithoutRawHeaderNorAddress() {
        var email = accountWithPassword("ACTIVE");
        var userAgent = "Mozilla/5.0 (Linux; Android 14; SM-A145) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36";
        browser().withUserAgent(userAgent).fromIp("41.223.96.7").post("/api/auth/login", identifiers(email, PASSWORD));
        browser().withUserAgent("inconnu").post("/api/auth/login", identifiers(email, PASSWORD));

        assertThat(journal("LOGIN")).containsExactly("Mot de passe · Chrome · Android", "Mot de passe");
        assertThat(jdbc.queryForList("select audit_log::text from audit_log", String.class))
                .allSatisfy(row -> assertThat(row).doesNotContain("SM-A145", "Mozilla", "41.223.96.7"));
    }
}
