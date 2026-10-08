package mr.cjd.site.auth.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import mr.cjd.site.auth.api.UtilisateurActuel;
import mr.cjd.site.auth.domaine.ConnexionService;
import mr.cjd.site.auth.domaine.ConsommationLienService;
import mr.cjd.site.auth.domaine.ConsommationLienService.Destination;
import mr.cjd.site.auth.domaine.DemandeLienService;
import mr.cjd.site.auth.domaine.ProfilService;
import mr.cjd.site.auth.infra.OuvertureSession;
import mr.cjd.site.auth.infra.RevocationSessions;
import mr.cjd.site.auth.web.dto.ConnexionReussie;
import mr.cjd.site.auth.web.dto.DemandeLien;
import mr.cjd.site.auth.web.dto.Identifiants;
import mr.cjd.site.auth.web.dto.Moi;
import mr.cjd.site.auth.web.dto.NouveauMotDePasse;
import mr.cjd.site.auth.web.dto.ReponseNeutre;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.authentication.logout.CookieClearingLogoutHandler;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Routes d'authentification (contrat : specs/001-auth-utilisateurs/contracts/auth-api.yaml). */
@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final DemandeLienService demandeLien;
    private final ConsommationLienService consommationLien;
    private final ConnexionService connexion;
    private final ProfilService profil;
    private final OuvertureSession ouvertureSession;
    private final RevocationSessions revocation;

    AuthController(
            DemandeLienService demandeLien,
            ConsommationLienService consommationLien,
            ConnexionService connexion,
            ProfilService profil,
            OuvertureSession ouvertureSession,
            RevocationSessions revocation) {
        this.demandeLien = demandeLien;
        this.consommationLien = consommationLien;
        this.connexion = connexion;
        this.profil = profil;
        this.ouvertureSession = ouvertureSession;
        this.revocation = revocation;
    }

    /** Réponse toujours identique, que l'adresse corresponde ou non à un compte actif (FR-003). */
    @PostMapping("/lien")
    ResponseEntity<ReponseNeutre> demanderLien(@Valid @RequestBody DemandeLien demande, HttpServletRequest requete) {
        demandeLien.demander(demande.email(), demande.motif(), requete.getRemoteAddr());
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(ReponseNeutre.LIEN_DEMANDE);
    }

    /** Appelé par la page Angular ouverte depuis l'e-mail ; ouvre la session sur l'appareil qui appelle (R-03). */
    @PostMapping("/lien/{jeton}")
    ConnexionReussie consommerLien(
            @PathVariable String jeton, HttpServletRequest requete, HttpServletResponse reponse) {
        var resultat = consommationLien.consommer(jeton, requete.getRemoteAddr());
        ouvertureSession.ouvrir(requete, reponse, resultat.utilisateur());
        if (resultat.destination() == Destination.MOT_DE_PASSE) {
            // « Mot de passe oublié » : les autres appareils sont déconnectés dès l'ouverture du lien, sans attendre
            // que le nouveau mot de passe soit enregistré (la personne peut fermer la page avant).
            revocation.revoquerSauf(
                    resultat.utilisateur().getId(), requete.getSession().getId());
        }
        return new ConnexionReussie(Moi.depuis(resultat.utilisateur()), resultat.destination());
    }

    /** Message d'échec unique et limitation par adresse et par IP (US2). */
    @PostMapping("/connexion")
    ConnexionReussie seConnecter(
            @Valid @RequestBody Identifiants identifiants, HttpServletRequest requete, HttpServletResponse reponse) {
        var utilisateur = connexion.connecter(identifiants.email(), identifiants.motDePasse(), requete.getRemoteAddr());
        ouvertureSession.ouvrir(requete, reponse, utilisateur);
        return new ConnexionReussie(Moi.depuis(utilisateur), Destination.TABLEAU_DE_BORD);
    }

    /** Définit ou change son mot de passe ; ses autres sessions sont fermées, la session courante reste ouverte. */
    @PutMapping("/moi/mot-de-passe")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void changerMotDePasse(
            @AuthenticationPrincipal UtilisateurActuel actuel,
            @Valid @RequestBody NouveauMotDePasse corps,
            HttpServletRequest requete) {
        connexion.changerMotDePasse(
                actuel.id(), corps.motDePasse(), requete.getSession().getId());
    }

    /** Détruit la session côté serveur (la ligne disparaît de la base) et efface le cookie. */
    @PostMapping("/deconnexion")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void seDeconnecter(HttpServletRequest requete, HttpServletResponse reponse, Authentication authentification) {
        new SecurityContextLogoutHandler().logout(requete, reponse, authentification);
        new CookieClearingLogoutHandler("SESSION").logout(requete, reponse, authentification);
    }

    /** Sert aussi à poser le cookie XSRF-TOKEN avant la première écriture (401 si non connecté). */
    @GetMapping("/moi")
    Moi moi(@AuthenticationPrincipal UtilisateurActuel actuel) {
        return profil.actif(actuel.id())
                .map(Moi::depuis)
                .orElseThrow(() -> new ErreurApi(HttpStatus.UNAUTHORIZED, "Non connecté", "Connexion requise."));
    }
}
