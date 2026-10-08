package mr.cjd.site.auth.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import mr.cjd.site.auth.api.UtilisateurActuel;
import mr.cjd.site.auth.domaine.ConsommationLienService;
import mr.cjd.site.auth.domaine.DemandeLienService;
import mr.cjd.site.auth.domaine.ProfilService;
import mr.cjd.site.auth.infra.OuvertureSession;
import mr.cjd.site.auth.web.dto.ConnexionReussie;
import mr.cjd.site.auth.web.dto.DemandeLien;
import mr.cjd.site.auth.web.dto.Moi;
import mr.cjd.site.auth.web.dto.ReponseNeutre;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Routes d'authentification (contrat : specs/001-auth-utilisateurs/contracts/auth-api.yaml). */
@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final DemandeLienService demandeLien;
    private final ConsommationLienService consommationLien;
    private final ProfilService profil;
    private final OuvertureSession ouvertureSession;

    AuthController(
            DemandeLienService demandeLien,
            ConsommationLienService consommationLien,
            ProfilService profil,
            OuvertureSession ouvertureSession) {
        this.demandeLien = demandeLien;
        this.consommationLien = consommationLien;
        this.profil = profil;
        this.ouvertureSession = ouvertureSession;
    }

    /** Réponse toujours identique, que l'adresse corresponde ou non à un compte actif (FR-003). */
    @PostMapping("/lien")
    ResponseEntity<ReponseNeutre> demanderLien(@Valid @RequestBody DemandeLien demande) {
        demandeLien.demander(demande.email());
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(ReponseNeutre.LIEN_DEMANDE);
    }

    /** Appelé par la page Angular ouverte depuis l'e-mail ; ouvre la session sur l'appareil qui appelle (R-03). */
    @PostMapping("/lien/{jeton}")
    ConnexionReussie consommerLien(
            @PathVariable String jeton, HttpServletRequest requete, HttpServletResponse reponse) {
        var resultat = consommationLien.consommer(jeton);
        ouvertureSession.ouvrir(requete, reponse, resultat.utilisateur());
        return new ConnexionReussie(Moi.depuis(resultat.utilisateur()), resultat.destination());
    }

    /** Sert aussi à poser le cookie XSRF-TOKEN avant la première écriture (401 si non connecté). */
    @GetMapping("/moi")
    Moi moi(@AuthenticationPrincipal UtilisateurActuel actuel) {
        return profil.actif(actuel.id())
                .map(Moi::depuis)
                .orElseThrow(() -> new ErreurApi(HttpStatus.UNAUTHORIZED, "Non connecté", "Connexion requise."));
    }
}
