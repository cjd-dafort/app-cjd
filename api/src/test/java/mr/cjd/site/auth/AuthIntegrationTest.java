package mr.cjd.site.auth;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import mr.cjd.site.auth.infra.AttemptLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Base des tests d'intégration d'authentification : vrai PostgreSQL 18 et vrai serveur SMTP (Mailpit) via
 * Testcontainers, un client qui garde les cookies et renvoie le jeton CSRF. Docker requis.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "server.servlet.session.cookie.secure=false",
            "cjd.admin-url=http://admin.test/admin",
            // Les tests écrits pour « toute dépense est validée » gardent ce cadre ; le seuil a ses propres tests.
            "cjd.cashbook.validation-threshold=0"
        })
public abstract class AuthIntegrationTest {

    // Conteneurs partagés par toute la JVM de test : démarrés une fois, arrêtés par Ryuk à la fin.
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");
    static final GenericContainer<?> MAILPIT =
            new GenericContainer<>("axllent/mailpit:latest").withExposedPorts(1025, 8025);

    /** Racine des médias propre aux tests (le logo téléversé y est écrit, jamais dans `api/data`). */
    protected static final java.nio.file.Path MEDIA;

    static {
        try {
            MEDIA = java.nio.file.Files.createTempDirectory("cjd-medias-test");
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
        POSTGRES.start();
        MAILPIT.start();
    }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("cjd.media.root", MEDIA::toString);
        // SPEC 003 : l'API sert /media comme le fait Caddy en production (mode développement), pour tester les URL.
        registry.add("cjd.media.serve-locally", () -> "true");
        registry.add("spring.mail.host", MAILPIT::getHost);
        registry.add("spring.mail.port", () -> MAILPIT.getMappedPort(1025));
    }

    private static final AtomicInteger COUNTER = new AtomicInteger();

    @LocalServerPort
    protected int port;

    @Autowired
    protected JdbcTemplate jdbc;

    @Autowired
    private AttemptLimiter limiter;

    @Autowired
    private mr.cjd.site.messages.infra.SlidingWindowLimiter messageLimiter;

    @Autowired
    private org.springframework.cache.CacheManager caches;

    @Autowired
    protected PasswordEncoder encoder;

    protected final Mailpit mailpit = new Mailpit(MAILPIT.getHost(), MAILPIT.getMappedPort(8025));

    @BeforeEach
    void reset() {
        limiter.reset();
        messageLimiter.reset();
        mailpit.deleteAll();
        jdbc.update("delete from audit_log");
        jdbc.update("delete from login_token");
        jdbc.update("delete from spring_session");
        // SPEC 002 : parametre.modifie_par référence utilisateur ; on vide les valeurs et les auteurs.
        jdbc.update("update setting set value = null, updated_by = null, updated_at = null");
        // SPEC 004 : l'accroche (ligne unique) référence utilisateur et media ; on la remet à l'état initial.
        jdbc.update(
                "update hero set title_fr = null, title_ar = null, highlighted_word_fr = null, highlighted_word_ar = null,"
                        + " intro_fr = null, intro_ar = null, button1_fr = null, button1_ar = null, button2_fr = null,"
                        + " button2_ar = null, photo_id = null, draft = null, status = 'DRAFT', version = 0,"
                        + " updated_by = null, updated_at = null, published_by = null, published_at = null where id = 1");
        // SPEC 005 : le constat (ligne unique) référence users ; on le remet à l'état initial.
        jdbc.update(
                "update findings set title_fr = null, title_ar = null, explanation_fr = null, explanation_ar = null,"
                        + " key_figures = '[]'::jsonb, exam_results = '[]'::jsonb, draft = null, status = 'DRAFT', version = 0,"
                        + " updated_by = null, updated_at = null, published_by = null, published_at = null where id = 1");
        // SPEC 006 : les actions référencent users et media (les résultats suivent par cascade).
        jdbc.update("delete from action");
        // SPEC 007 : membres et partenaires référencent users et media ; les quatre publics (lignes fixes) sont vidés.
        jdbc.update("delete from board_member");
        jdbc.update("delete from partner");
        jdbc.update("update audience set position = case key when 'PUBLIC' then 0 when 'NGO' then 1"
                + " when 'COMPANY' then 2 else 3 end");
        jdbc.update("update audience set title_fr = null, title_ar = null, text_fr = null, text_ar = null, version = 0,"
                + " updated_by = null, updated_at = null");
        // SPEC 008 : « Qui sommes-nous » (ligne unique, référence users) et ses missions.
        jdbc.update("delete from about_mission");
        jdbc.update("update about set title_fr = null, title_ar = null, presentation_fr = null, presentation_ar = null,"
                + " vision_fr = null, vision_ar = null, action_area_fr = null, action_area_ar = null, version = 0,"
                + " updated_by = null, updated_at = null where id = 1");
        // SPEC 009 : les messages référencent users (traité par, note) ; ils partent avant les comptes.
        jdbc.update("delete from message");
        // SPEC 010 : les actualités référencent users et media.
        jdbc.update("delete from news");
        // SPEC 014 : les paiements de cotisation référencent la caisse et users ; ils partent avant elle.
        // SPEC 007.1 : un membre du bureau peut référencer une fiche du registre ; les deux tables se vident ensemble.
        jdbc.update(
                "truncate board_member, membership_card, due_receipt, due_payment_month, due_payment, due_month, due,"
                        + " due_scale_amount, due_scale, due_reminder, member_photo_undo, member");
        // SPEC 013 : la caisse référence users. TRUNCATE ne déclenche pas la garde ligne à ligne des opérations (qui
        // refuse tout DELETE) ; les catégories initiales (identifiants fixes) sont remises à leur état d'origine.
        // SPEC 015 : rattachements, subventions et synthèses référencent la caisse et users ; vidés en même temps.
        jdbc.update("truncate transaction_allocation_history, transaction_allocation, grant_funding,"
                + " transparency_report, cash_receipt, due_receipt, due_payment_month, due_payment, cash_transaction_change, cash_transaction,"
                + " cash_operation_counter, income_receipt_counter, cash_count, cash_month_closing, cash_account");
        jdbc.update("delete from cash_category where id::text not like '00000000-0000-7013-8000-%'");
        jdbc.update("update cash_category set active = true, updated_by = null, updated_at = null");
        // SPEC 003 : media.televerse_par et updated_by référencent utilisateur.
        jdbc.update("delete from media");
        // La base est remise à zéro hors de l'application : le cache public ne le sait pas, on le vide ici.
        caches.getCacheNames().forEach(name -> caches.getCache(name).clear());
        // SPEC 038 : la trace d'un chargement référence son auteur.
        jdbc.update("delete from club_data_import");
        jdbc.update("delete from users");
    }

    protected TestHttpClient browser() {
        return new TestHttpClient(port);
    }

    /** Adresse unique pour chaque appel : les compteurs et les e-mails ne se mélangent pas entre tests. */
    protected String address() {
        return "membre-" + COUNTER.incrementAndGet() + "@exemple.test";
    }

    protected UUID createUser(String email, String role, String status) {
        var id = UUID.randomUUID();
        jdbc.update(
                "insert into users (id, email, name, role, status, created_at, updated_at)"
                        + " values (?, ?, ?, ?, ?, now(), now())",
                id,
                email,
                "Membre de test",
                role,
                status);
        return id;
    }

    /** Définit le mot de passe d'un compte existant (hash Argon2id, comme le fait l'application). */
    protected void definePassword(String email, String password) {
        jdbc.update("update users set password_hash = ? where email = ?", encoder.encode(password), email);
    }

    protected static String identifiers(String email, String password) {
        return "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password);
    }

    /** Utilisateur connecté dans son propre navigateur. */
    protected record OpenSession(TestHttpClient browser, UUID id, String email) {}

    /** Crée un compte actif du rôle donné et ouvre sa session (parcours complet par lien magique). */
    protected OpenSession openSession(String role) {
        var email = address();
        var id = createUser(email, role, "ACTIVE");
        var browser = browser();
        connect(browser, email);
        return new OpenSession(browser, id, email);
    }

    protected static String invitation(String name, String email, String role) {
        return "{\"name\":\"%s\",\"email\":\"%s\",\"role\":\"%s\"}".formatted(name, email, role);
    }

    protected static String json(String field, String value) {
        return "{\"%s\":\"%s\"}".formatted(field, value);
    }

    /** Parcours complet : demande de lien, lecture du nouvel e-mail, ouverture du lien dans ce navigateur. */
    protected TestHttpClient.Reply connect(TestHttpClient browser, String email) {
        var alreadyReceived = mailpit.messagesFor(email).size();
        assertStatus(browser.post("/api/auth/link", json("email", email)), 202);
        var id = mailpit.wait(email, alreadyReceived + 1).get(0); // le plus récent
        var response = browser.post("/api/auth/link/" + mailpit.token(id), "{}");
        assertStatus(response, 200);
        return response;
    }

    private static void assertStatus(TestHttpClient.Reply response, int expected) {
        if (response.status() != expected) {
            throw new AssertionError(
                    "Statut %d attendu, reçu %d : %s".formatted(expected, response.status(), response.body()));
        }
    }

    /**
     * Activités d'un type, de la plus ancienne à la plus récente, telles que le journal les montre (SPEC 011.1) :
     * « détail | champ : ancienne → nouvelle ; champ modifié ».
     */
    protected java.util.List<String> journal(String action) {
        return jdbc.queryForList("""
                select detail || coalesce(' | ' || (
                    select string_agg(coalesce(c ->> 'field' || ' ', '') || case
                        when (c ->> 'masked')::boolean then 'modifié'
                        else ': ' || coalesce(c ->> 'from', '(vide)') || ' → ' || coalesce(c ->> 'to', '(vide)')
                        end, ' ; ' order by n)
                    from jsonb_array_elements(changes) with ordinality as x(c, n)), '')
                from audit_log where action = ? order by id
                """, String.class, action).stream()
                .map(line -> line == null ? null : line.replace('\u00a0', ' '))
                .toList();
    }
}
