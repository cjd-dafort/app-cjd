package mr.cjd.site.auth.domaine;

import java.time.Clock;
import mr.cjd.site.auth.infra.GenerateurJeton;
import mr.cjd.site.auth.infra.JetonConnexionRepository;
import mr.cjd.site.auth.infra.LimiteurTentatives;
import mr.cjd.site.auth.infra.UtilisateurRepository;
import mr.cjd.site.commun.ActiviteEffectuee;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Consommation d'un lien reçu par e-mail : usage unique, ouverture de session faite par l'appelant. */
@Service
public class ConsommationLienService {

    /** Où envoyer la personne une fois connectée. */
    public enum Destination {
        TABLEAU_DE_BORD,
        MOT_DE_PASSE
    }

    public record LienConsomme(Utilisateur utilisateur, Destination destination) {}

    private final UtilisateurRepository utilisateurs;
    private final JetonConnexionRepository jetons;
    private final GenerateurJeton generateur;
    private final LimiteurTentatives limiteur;
    private final ApplicationEventPublisher evenements;
    private final Clock horloge;

    ConsommationLienService(
            UtilisateurRepository utilisateurs,
            JetonConnexionRepository jetons,
            GenerateurJeton generateur,
            LimiteurTentatives limiteur,
            ApplicationEventPublisher evenements,
            Clock horloge) {
        this.utilisateurs = utilisateurs;
        this.jetons = jetons;
        this.generateur = generateur;
        this.limiteur = limiteur;
        this.evenements = evenements;
        this.horloge = horloge;
    }

    /** @throws ErreurApi 410 si le lien est inconnu, déjà utilisé, expiré ou remplacé */
    @Transactional
    public LienConsomme consommer(String jetonRecu, String ip) {
        limiteur.consommerOuvertureLien(ip);
        var maintenant = horloge.instant();
        var jeton = jetons.findByJetonHash(generateur.hacher(jetonRecu)).orElseThrow(ErreurApi::lienInvalide);
        if (jetons.marquerUtilise(jeton.getId(), maintenant) == 0) {
            throw ErreurApi.lienInvalide(); // déjà utilisé, expiré, ou course perdue contre un autre appel
        }
        var utilisateur = utilisateurs.findById(jeton.getUtilisateurId()).orElseThrow(ErreurApi::lienInvalide);
        var statutAttendu =
                jeton.getType() == TypeJeton.INVITATION ? StatutUtilisateur.INVITE : StatutUtilisateur.ACTIF;
        if (utilisateur.getStatut() != statutAttendu) {
            throw ErreurApi.lienInvalide(); // compte désactivé ou statut incompatible depuis la demande
        }
        if (utilisateur.getStatut() == StatutUtilisateur.INVITE) {
            utilisateur.activer(maintenant);
        }
        utilisateur.enregistrerActivite(maintenant);
        evenements.publishEvent(new ActiviteEffectuee(
                utilisateur.getId(),
                "CONNEXION",
                "UTILISATEUR",
                utilisateur.getId().toString(),
                "Connexion par lien",
                maintenant));
        // Après un lien de réinitialisation, on mène la personne droit au formulaire de changement de mot de passe.
        var destination =
                jeton.getType() == TypeJeton.REINITIALISATION ? Destination.MOT_DE_PASSE : Destination.TABLEAU_DE_BORD;
        return new LienConsomme(utilisateur, destination);
    }
}
