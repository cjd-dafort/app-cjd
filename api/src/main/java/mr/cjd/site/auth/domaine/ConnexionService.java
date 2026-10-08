package mr.cjd.site.auth.domaine;

import java.time.Clock;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import mr.cjd.site.auth.infra.LimiteurTentatives;
import mr.cjd.site.auth.infra.RevocationSessions;
import mr.cjd.site.auth.infra.UtilisateurRepository;
import mr.cjd.site.commun.ActiviteEffectuee;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Connexion par e-mail et mot de passe (US2) et changement de mot de passe. */
@Service
public class ConnexionService {

    static final String MESSAGE_IDENTIFIANTS = "E-mail ou mot de passe incorrect";
    private static final long ATTENTE_HACHAGE_SECONDES = 2;

    private final UtilisateurRepository utilisateurs;
    private final PasswordEncoder encodeur;
    private final LimiteurTentatives limiteur;
    private final RevocationSessions revocation;
    private final ApplicationEventPublisher evenements;
    private final Clock horloge;
    private final TransactionTemplate transaction;
    /** Plafonne les hachages Argon2 simultanés (mémoire et temps de calcul) : au-delà, on répond 429. */
    private final Semaphore hachages;
    /** Hash d'un mot de passe inventé : on le vérifie quand le compte n'existe pas, pour un temps de réponse comparable. */
    private final String hashFactice;

    ConnexionService(
            UtilisateurRepository utilisateurs,
            PasswordEncoder encodeur,
            LimiteurTentatives limiteur,
            RevocationSessions revocation,
            ApplicationEventPublisher evenements,
            Clock horloge,
            PlatformTransactionManager gestionnaireTransactions,
            @Value("${cjd.auth.hachages-simultanes}") int hachagesSimultanes) {
        this.utilisateurs = utilisateurs;
        this.encodeur = encodeur;
        this.limiteur = limiteur;
        this.revocation = revocation;
        this.evenements = evenements;
        this.horloge = horloge;
        this.transaction = new TransactionTemplate(gestionnaireTransactions);
        this.hachages = new Semaphore(hachagesSimultanes);
        this.hashFactice = encodeur.encode("mot-de-passe-factice-" + UUID.randomUUID());
    }

    /**
     * Pas de transaction autour du hachage : une connexion à la base ne reste pas bloquée pendant le calcul Argon2.
     *
     * @throws ErreurApi 429 si la limite d'essais est atteinte (adresse ou IP) ou si le serveur est occupé, 401
     *     « E-mail ou mot de passe incorrect » sinon : le message ne dit jamais lequel des deux est faux (US2.2, FR-003)
     */
    public Utilisateur connecter(String emailSaisi, String motDePasse, String ip) {
        var email = Utilisateur.normaliser(emailSaisi);
        limiteur.reserverTentativeConnexion(email, ip); // avant le hachage : pas de course entre requêtes simultanées

        var utilisateur = utilisateurs.findByEmail(email).filter(Utilisateur::estActif);
        var hash = utilisateur.map(Utilisateur::getMotDePasseHash).orElse(null);
        boolean valide;
        try {
            if (!hachages.tryAcquire(ATTENTE_HACHAGE_SECONDES, TimeUnit.SECONDS)) {
                limiteur.annulerTentativeConnexion(email, ip);
                throw ErreurApi.tropDeDemandes(5);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            limiteur.annulerTentativeConnexion(email, ip);
            throw ErreurApi.tropDeDemandes(5);
        }
        try {
            valide = encodeur.matches(motDePasse, hash != null ? hash : hashFactice) && hash != null;
        } finally {
            hachages.release();
        }
        if (!valide) {
            // La tentative réservée reste décomptée : c'est un échec.
            throw new ErreurApi(HttpStatus.UNAUTHORIZED, "Identifiants incorrects", MESSAGE_IDENTIFIANTS);
        }
        limiteur.rembourserTentativeConnexion(email, ip);

        var connecte = utilisateur.orElseThrow();
        var maintenant = horloge.instant();
        transaction.executeWithoutResult(statut -> {
            utilisateurs.enregistrerActivite(connecte.getId(), maintenant);
            evenements.publishEvent(new ActiviteEffectuee(
                    connecte.getId(),
                    "CONNEXION",
                    "UTILISATEUR",
                    connecte.getId().toString(),
                    "Connexion par mot de passe",
                    maintenant));
        });
        return connecte;
    }

    /**
     * Définit ou change le mot de passe de l'utilisateur connecté. Ses autres sessions sont fermées (US4.2) : si le
     * mot de passe avait été compromis, un appareil déjà connecté ne garde pas l'accès. La session courante reste
     * ouverte.
     */
    @Transactional
    public void changerMotDePasse(UUID utilisateurId, String nouveauMotDePasse, String sessionCouranteId) {
        var maintenant = horloge.instant();
        var utilisateur = utilisateurs
                .findById(utilisateurId)
                .filter(Utilisateur::estActif)
                .orElseThrow(() -> new ErreurApi(HttpStatus.UNAUTHORIZED, "Non connecté", "Connexion requise."));
        utilisateur.definirMotDePasse(encodeur.encode(nouveauMotDePasse), maintenant);
        evenements.publishEvent(new ActiviteEffectuee(
                utilisateur.getId(),
                "CHANGEMENT_MOT_DE_PASSE",
                "UTILISATEUR",
                utilisateur.getId().toString(),
                "Changement de mot de passe",
                maintenant));
        revocation.revoquerSauf(utilisateurId, sessionCouranteId);
    }
}
