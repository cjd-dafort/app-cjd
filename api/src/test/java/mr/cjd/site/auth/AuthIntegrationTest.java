package mr.cjd.site.auth;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import mr.cjd.site.auth.infra.LimiteurTentatives;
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
        properties = {"server.servlet.session.cookie.secure=false", "cjd.admin-url=http://admin.test/admin"})
public abstract class AuthIntegrationTest {

    // Conteneurs partagés par toute la JVM de test : démarrés une fois, arrêtés par Ryuk à la fin.
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");
    static final GenericContainer<?> MAILPIT =
            new GenericContainer<>("axllent/mailpit:latest").withExposedPorts(1025, 8025);

    /** Racine des médias propre aux tests (le logo téléversé y est écrit, jamais dans `api/data`). */
    protected static final java.nio.file.Path MEDIAS;

    static {
        try {
            MEDIAS = java.nio.file.Files.createTempDirectory("cjd-medias-test");
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
        POSTGRES.start();
        MAILPIT.start();
    }

    @DynamicPropertySource
    static void proprietes(DynamicPropertyRegistry registre) {
        registre.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registre.add("spring.datasource.username", POSTGRES::getUsername);
        registre.add("spring.datasource.password", POSTGRES::getPassword);
        registre.add("cjd.medias.racine", MEDIAS::toString);
        // SPEC 003 : l'API sert /media comme le fait Caddy en production (mode développement), pour tester les URL.
        registre.add("cjd.medias.servir-localement", () -> "true");
        registre.add("spring.mail.host", MAILPIT::getHost);
        registre.add("spring.mail.port", () -> MAILPIT.getMappedPort(1025));
    }

    private static final AtomicInteger COMPTEUR = new AtomicInteger();

    @LocalServerPort
    protected int port;

    @Autowired
    protected JdbcTemplate jdbc;

    @Autowired
    private LimiteurTentatives limiteur;

    @Autowired
    private org.springframework.cache.CacheManager caches;

    @Autowired
    protected PasswordEncoder encodeur;

    protected final Mailpit mailpit = new Mailpit(MAILPIT.getHost(), MAILPIT.getMappedPort(8025));

    @BeforeEach
    void remiseAZero() {
        limiteur.reinitialiser();
        mailpit.toutSupprimer();
        jdbc.update("delete from journal");
        jdbc.update("delete from jeton_connexion");
        jdbc.update("delete from spring_session");
        // SPEC 002 : parametre.modifie_par référence utilisateur ; on vide les valeurs et les auteurs.
        jdbc.update("update parametre set valeur = null, modifie_par = null, modifie_le = null");
        // SPEC 004 : l'accroche (ligne unique) référence utilisateur et media ; on la remet à l'état initial.
        jdbc.update("update accroche set titre_fr = null, titre_ar = null, mot_valeur_fr = null, mot_valeur_ar = null,"
                + " intro_fr = null, intro_ar = null, bouton1_fr = null, bouton1_ar = null, bouton2_fr = null,"
                + " bouton2_ar = null, photo_id = null, brouillon = null, statut = 'BROUILLON', version = 0,"
                + " modifie_par = null, modifie_le = null, publie_par = null, publie_le = null where id = 1");
        // SPEC 003 : media.televerse_par et updated_by référencent utilisateur.
        jdbc.update("delete from media");
        // La base est remise à zéro hors de l'application : le cache public ne le sait pas, on le vide ici.
        caches.getCacheNames().forEach(nom -> caches.getCache(nom).clear());
        jdbc.update("delete from utilisateur");
    }

    protected ClientHttp navigateur() {
        return new ClientHttp(port);
    }

    /** Adresse unique pour chaque appel : les compteurs et les e-mails ne se mélangent pas entre tests. */
    protected String adresse() {
        return "membre-" + COMPTEUR.incrementAndGet() + "@exemple.test";
    }

    protected UUID creerUtilisateur(String email, String role, String statut) {
        var id = UUID.randomUUID();
        jdbc.update(
                "insert into utilisateur (id, email, nom, role, statut, created_at, updated_at)"
                        + " values (?, ?, ?, ?, ?, now(), now())",
                id,
                email,
                "Membre de test",
                role,
                statut);
        return id;
    }

    /** Définit le mot de passe d'un compte existant (hash Argon2id, comme le fait l'application). */
    protected void definirMotDePasse(String email, String motDePasse) {
        jdbc.update("update utilisateur set mot_de_passe_hash = ? where email = ?", encodeur.encode(motDePasse), email);
    }

    protected static String identifiants(String email, String motDePasse) {
        return "{\"email\":\"%s\",\"motDePasse\":\"%s\"}".formatted(email, motDePasse);
    }

    /** Utilisateur connecté dans son propre navigateur. */
    protected record SessionOuverte(ClientHttp navigateur, UUID id, String email) {}

    /** Crée un compte actif du rôle donné et ouvre sa session (parcours complet par lien magique). */
    protected SessionOuverte sessionOuverte(String role) {
        var email = adresse();
        var id = creerUtilisateur(email, role, "ACTIF");
        var navigateur = navigateur();
        connecter(navigateur, email);
        return new SessionOuverte(navigateur, id, email);
    }

    protected static String invitation(String nom, String email, String role) {
        return "{\"nom\":\"%s\",\"email\":\"%s\",\"role\":\"%s\"}".formatted(nom, email, role);
    }

    protected static String json(String champ, String valeur) {
        return "{\"%s\":\"%s\"}".formatted(champ, valeur);
    }

    /** Parcours complet : demande de lien, lecture du nouvel e-mail, ouverture du lien dans ce navigateur. */
    protected ClientHttp.Reponse connecter(ClientHttp navigateur, String email) {
        var dejaRecus = mailpit.messagesPour(email).size();
        assertStatut(navigateur.post("/api/auth/lien", json("email", email)), 202);
        var id = mailpit.attendre(email, dejaRecus + 1).get(0); // le plus récent
        var reponse = navigateur.post("/api/auth/lien/" + mailpit.jeton(id), "{}");
        assertStatut(reponse, 200);
        return reponse;
    }

    private static void assertStatut(ClientHttp.Reponse reponse, int attendu) {
        if (reponse.statut() != attendu) {
            throw new AssertionError(
                    "Statut %d attendu, reçu %d : %s".formatted(attendu, reponse.statut(), reponse.corps()));
        }
    }
}
