package mr.cjd.site.auth.domaine;

import java.time.Clock;
import java.time.Duration;
import mr.cjd.site.auth.infra.GenerateurJeton;
import mr.cjd.site.auth.infra.JetonConnexionRepository;
import mr.cjd.site.auth.infra.LimiteurTentatives;
import mr.cjd.site.auth.infra.UtilisateurRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Demande de lien magique (US1) ou de réinitialisation du mot de passe (US2). Le résultat est identique que l'adresse corresponde ou non à un compte actif
 * (FR-003) : l'appelant ne peut pas distinguer les deux cas.
 */
@Service
public class DemandeLienService {

    private final UtilisateurRepository utilisateurs;
    private final JetonConnexionRepository jetons;
    private final GenerateurJeton generateur;
    private final LimiteurTentatives limiteur;
    private final ApplicationEventPublisher evenements;
    private final Clock horloge;
    private final Duration dureeLien;

    DemandeLienService(
            UtilisateurRepository utilisateurs,
            JetonConnexionRepository jetons,
            GenerateurJeton generateur,
            LimiteurTentatives limiteur,
            ApplicationEventPublisher evenements,
            Clock horloge,
            @Value("${cjd.auth.duree-lien-connexion}") Duration dureeLien) {
        this.utilisateurs = utilisateurs;
        this.jetons = jetons;
        this.generateur = generateur;
        this.limiteur = limiteur;
        this.evenements = evenements;
        this.horloge = horloge;
        this.dureeLien = dureeLien;
    }

    @Transactional
    public void demander(String emailSaisi, MotifLien motif) {
        var email = Utilisateur.normaliser(emailSaisi);
        limiteur.consommerDemandeLien(email); // 429 pour toute adresse, connue ou non
        var type = motif.typeJeton();
        utilisateurs.findByEmail(email).filter(Utilisateur::estActif).ifPresent(utilisateur -> {
            var maintenant = horloge.instant();
            // Seul le dernier lien demandé est valable.
            jetons.supprimerNonUtilises(utilisateur.getId(), type);
            var jeton = generateur.generer();
            jetons.save(new JetonConnexion(
                    utilisateur.getId(),
                    generateur.hacher(jeton),
                    type,
                    maintenant.plus(dureeLien),
                    maintenant));
            evenements.publishEvent(
                    new LienAEnvoyer(utilisateur.getEmail(), utilisateur.getNom(), type, jeton));
        });
    }
}
