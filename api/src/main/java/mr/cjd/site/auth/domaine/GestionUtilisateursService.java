package mr.cjd.site.auth.domaine;

import java.time.Clock;
import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.infra.GenerateurJeton;
import mr.cjd.site.auth.infra.JetonConnexionRepository;
import mr.cjd.site.auth.infra.RevocationSessions;
import mr.cjd.site.auth.infra.UtilisateurRepository;
import mr.cjd.site.commun.ActiviteEffectuee;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Gestion des comptes par l'administrateur (US3) : invitation, renvoi, changement de rôle, désactivation,
 * réactivation. Une transaction par cas d'usage ; chaque action est journalisée (FR-010).
 */
@Service
public class GestionUtilisateursService {

    private static final String MESSAGE_DERNIER_ADMIN = "Il doit rester au moins un administrateur actif.";

    private final UtilisateurRepository utilisateurs;
    private final JetonConnexionRepository jetons;
    private final GenerateurJeton generateur;
    private final RevocationSessions revocation;
    private final ApplicationEventPublisher evenements;
    private final Clock horloge;
    private final Duration dureeInvitation;

    GestionUtilisateursService(
            UtilisateurRepository utilisateurs,
            JetonConnexionRepository jetons,
            GenerateurJeton generateur,
            RevocationSessions revocation,
            ApplicationEventPublisher evenements,
            Clock horloge,
            @Value("${cjd.auth.duree-invitation}") Duration dureeInvitation) {
        this.utilisateurs = utilisateurs;
        this.jetons = jetons;
        this.generateur = generateur;
        this.revocation = revocation;
        this.evenements = evenements;
        this.horloge = horloge;
        this.dureeInvitation = dureeInvitation;
    }

    /** Administrateurs d'abord, puis par nom (FR-008). */
    @Transactional(readOnly = true)
    public List<Utilisateur> lister() {
        return utilisateurs.findAll().stream()
                .sorted(Comparator.comparing(Utilisateur::getRole)
                        .thenComparing(Utilisateur::getNom, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    /** @throws ErreurApi 409 si l'adresse (normalisée) est déjà utilisée */
    @Transactional
    public Utilisateur inviter(UUID acteur, String nom, String email, Role role) {
        var maintenant = horloge.instant();
        var adresse = Utilisateur.normaliser(email);
        if (utilisateurs.findByEmail(adresse).isPresent()) {
            throw adresseDejaUtilisee();
        }
        Utilisateur invite;
        try {
            invite = utilisateurs.saveAndFlush(Utilisateur.invite(adresse, nom, role, maintenant, acteur));
        } catch (DataIntegrityViolationException e) {
            throw adresseDejaUtilisee(); // deux invitations simultanées de la même adresse
        }
        envoyerInvitation(invite, maintenant);
        journaliser(acteur, "INVITATION", invite, "Invitation envoyée", maintenant);
        return invite;
    }

    /** Génère un nouveau lien de 7 jours qui annule l'ancien (clarification 4). */
    @Transactional
    public void renvoyerInvitation(UUID acteur, UUID id) {
        var maintenant = horloge.instant();
        var invite = trouver(id);
        if (invite.getStatut() != StatutUtilisateur.INVITE) {
            throw new ErreurApi(
                    HttpStatus.CONFLICT, "Invitation impossible", "Ce compte n'est pas en attente d'invitation.");
        }
        envoyerInvitation(invite, maintenant);
        journaliser(acteur, "RENVOI_INVITATION", invite, "Invitation renvoyée", maintenant);
    }

    /**
     * Change le rôle et/ou le statut d'un compte. Le verrou sur les administrateurs actifs sérialise les demandes
     * simultanées : le système ne peut jamais se retrouver sans administrateur actif (FR-007, R-12).
     */
    @Transactional
    public Utilisateur modifier(UUID acteur, UUID id, Role nouveauRole, StatutUtilisateur nouveauStatut) {
        var maintenant = horloge.instant();
        var administrateursActifs = utilisateurs.findAvecVerrou(Role.ADMIN, StatutUtilisateur.ACTIF);
        var cible = trouver(id);

        if (nouveauRole != null && nouveauRole != cible.getRole()) {
            if (cible.estAdministrateurActif() && administrateursActifs.size() <= 1) {
                throw dernierAdministrateur();
            }
            cible.changerRole(nouveauRole, maintenant, acteur);
            // Le rôle est copié dans la session à la connexion : on la ferme pour qu'il soit repris à jour.
            revocation.revoquerToutes(cible.getId());
            journaliser(acteur, "CHANGEMENT_ROLE", cible, "Rôle changé en " + nouveauRole, maintenant);
        }

        if (nouveauStatut == StatutUtilisateur.DESACTIVE && cible.getStatut() != StatutUtilisateur.DESACTIVE) {
            if (cible.estAdministrateurActif() && administrateursActifs.size() <= 1) {
                throw dernierAdministrateur();
            }
            cible.desactiver(maintenant, acteur);
            revocation.revoquerToutes(cible.getId()); // les sessions ouvertes sont fermées immédiatement (US3.3)
            // Un lien d'invitation ou de connexion encore valable ne doit pas redevenir utilisable à la réactivation.
            jetons.supprimerTousNonUtilises(cible.getId());
            journaliser(acteur, "DESACTIVATION", cible, "Compte désactivé", maintenant);
        } else if (nouveauStatut == StatutUtilisateur.ACTIF && cible.getStatut() != StatutUtilisateur.ACTIF) {
            if (cible.getStatut() != StatutUtilisateur.DESACTIVE) {
                throw new ErreurApi(
                        HttpStatus.CONFLICT, "Réactivation impossible", "Seul un compte désactivé peut être réactivé.");
            }
            cible.reactiver(maintenant, acteur);
            journaliser(acteur, "REACTIVATION", cible, "Compte réactivé", maintenant);
        }
        return cible;
    }

    private void envoyerInvitation(Utilisateur invite, java.time.Instant maintenant) {
        jetons.supprimerNonUtilises(invite.getId(), TypeJeton.INVITATION);
        var jeton = generateur.generer();
        jetons.save(new JetonConnexion(
                invite.getId(),
                generateur.hacher(jeton),
                TypeJeton.INVITATION,
                maintenant.plus(dureeInvitation),
                maintenant));
        evenements.publishEvent(new LienAEnvoyer(invite.getEmail(), invite.getNom(), TypeJeton.INVITATION, jeton));
    }

    private void journaliser(UUID acteur, String action, Utilisateur cible, String libelle, java.time.Instant quand) {
        evenements.publishEvent(new ActiviteEffectuee(
                acteur, action, "UTILISATEUR", cible.getId().toString(), libelle, quand));
    }

    private Utilisateur trouver(UUID id) {
        return utilisateurs
                .findById(id)
                .orElseThrow(() -> new ErreurApi(HttpStatus.NOT_FOUND, "Introuvable", "Ce compte n'existe pas."));
    }

    private static ErreurApi adresseDejaUtilisee() {
        return new ErreurApi(HttpStatus.CONFLICT, "Adresse déjà utilisée", "Cette adresse e-mail est déjà utilisée.");
    }

    private static ErreurApi dernierAdministrateur() {
        return new ErreurApi(HttpStatus.CONFLICT, "Dernier administrateur", MESSAGE_DERNIER_ADMIN);
    }
}
