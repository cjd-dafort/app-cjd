package mr.cjd.site.auth.domaine;

import java.time.Clock;
import java.util.UUID;
import mr.cjd.site.auth.infra.LimiteurTentatives;
import mr.cjd.site.auth.infra.RevocationSessions;
import mr.cjd.site.auth.infra.UtilisateurRepository;
import mr.cjd.site.commun.ActiviteEffectuee;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Connexion par e-mail et mot de passe (US2) et changement de mot de passe. */
@Service
public class ConnexionService {

    static final String MESSAGE_IDENTIFIANTS = "E-mail ou mot de passe incorrect";

    private final UtilisateurRepository utilisateurs;
    private final PasswordEncoder encodeur;
    private final LimiteurTentatives limiteur;
    private final RevocationSessions revocation;
    private final ApplicationEventPublisher evenements;
    private final Clock horloge;
    /** Hash d'un mot de passe inventé : on le vérifie quand le compte n'existe pas, pour un temps de réponse comparable. */
    private final String hashFactice;

    ConnexionService(
            UtilisateurRepository utilisateurs,
            PasswordEncoder encodeur,
            LimiteurTentatives limiteur,
            RevocationSessions revocation,
            ApplicationEventPublisher evenements,
            Clock horloge) {
        this.utilisateurs = utilisateurs;
        this.encodeur = encodeur;
        this.limiteur = limiteur;
        this.revocation = revocation;
        this.evenements = evenements;
        this.horloge = horloge;
        this.hashFactice = encodeur.encode("mot-de-passe-factice-" + UUID.randomUUID());
    }

    /**
     * @throws ErreurApi 429 si la limite d'échecs est atteinte (adresse ou IP), 401 « E-mail ou mot de passe
     *     incorrect » sinon : le message ne dit jamais lequel des deux est faux (US2.2, FR-003)
     */
    @Transactional
    public Utilisateur connecter(String emailSaisi, String motDePasse, String ip) {
        var email = Utilisateur.normaliser(emailSaisi);
        limiteur.verifierConnexionPossible(email, ip);

        var utilisateur = utilisateurs.findByEmail(email).filter(Utilisateur::estActif);
        var hash = utilisateur.map(Utilisateur::getMotDePasseHash).orElse(null);
        var valide = encodeur.matches(motDePasse, hash != null ? hash : hashFactice) && hash != null;
        if (!valide) {
            limiteur.enregistrerEchec(email, ip);
            throw new ErreurApi(HttpStatus.UNAUTHORIZED, "Identifiants incorrects", MESSAGE_IDENTIFIANTS);
        }

        var maintenant = horloge.instant();
        var connecte = utilisateur.orElseThrow();
        connecte.enregistrerActivite(maintenant);
        evenements.publishEvent(new ActiviteEffectuee(
                connecte.getId(),
                "CONNEXION",
                "UTILISATEUR",
                connecte.getId().toString(),
                "Connexion par mot de passe",
                maintenant));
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
