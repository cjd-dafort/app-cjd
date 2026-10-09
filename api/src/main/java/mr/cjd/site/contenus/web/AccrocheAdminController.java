package mr.cjd.site.contenus.web;

import jakarta.validation.Valid;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.NomsUtilisateurs;
import mr.cjd.site.auth.api.UtilisateurActuel;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.contenus.domaine.Accroche;
import mr.cjd.site.contenus.domaine.AccrocheService;
import mr.cjd.site.contenus.domaine.ContenuAccroche;
import mr.cjd.site.contenus.web.dto.AccrocheAdmin;
import mr.cjd.site.contenus.web.dto.DemandePublication;
import mr.cjd.site.contenus.web.dto.LienApercu;
import mr.cjd.site.contenus.web.dto.ResultatPublication;
import mr.cjd.site.contenus.web.dto.SaisieAccroche;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Accroche de la page d'accueil, réservée aux administrateurs (contrat : contracts/accroche-api.yaml). */
@RestController
@RequestMapping("/api/admin/accroche")
@PreAuthorize("hasRole('ADMIN')")
class AccrocheAdminController {

    private final AccrocheService service;
    private final NomsUtilisateurs noms;

    AccrocheAdminController(AccrocheService service, NomsUtilisateurs noms) {
        this.service = service;
        this.noms = noms;
    }

    @GetMapping
    AccrocheAdmin lire() {
        return versDto(service.lire());
    }

    @PutMapping
    AccrocheAdmin enregistrer(
            @AuthenticationPrincipal UtilisateurActuel acteur, @Valid @RequestBody SaisieAccroche saisie) {
        var contenu = new ContenuAccroche(
                saisie.titre(),
                saisie.motValeur(),
                saisie.intro(),
                saisie.bouton1(),
                saisie.bouton2(),
                saisie.photoId());
        return versDto(service.enregistrer(saisie.version(), contenu, acteur.id()));
    }

    @PostMapping("/publier")
    ResultatPublication publier(
            @AuthenticationPrincipal UtilisateurActuel acteur, @Valid @RequestBody DemandePublication demande) {
        var publiee = service.publier(demande.version(), acteur.id());
        var avertissements = new ArrayList<ResultatPublication.Avertissement>();
        for (var champ : publiee.versionDeTravail().champsArVides()) {
            avertissements.add(new ResultatPublication.Avertissement(
                    champ.nom(), "Version arabe incomplète : « " + champ.libelle() + " » n'a pas de version arabe."));
        }
        return new ResultatPublication(versDto(publiee), avertissements);
    }

    /** Adresse d'aperçu (jeton de 10 minutes) ; jamais mise en cache. {@code lang} : « fr » ou « ar ». */
    @GetMapping("/apercu")
    ResponseEntity<LienApercu> apercu(@RequestParam(required = false) String lang) {
        var lien = service.lienApercu(Langue.depuis(lang));
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new LienApercu(lien.url(), lien.expireLe()));
    }

    private AccrocheAdmin versDto(Accroche accroche) {
        var auteurs = new ArrayList<UUID>();
        if (accroche.getModifiePar() != null) {
            auteurs.add(accroche.getModifiePar());
        }
        if (accroche.getPubliePar() != null) {
            auteurs.add(accroche.getPubliePar());
        }
        var nomsParId = noms.noms(auteurs);
        var travail = accroche.versionDeTravail();
        List<String> champsArVides =
                travail.champsArVides().stream().map(c -> c.nom()).toList();
        var completude = travail.completudeAr();
        return new AccrocheAdmin(
                accroche.getVersion(),
                accroche.getStatut(),
                new AccrocheAdmin.Travail(
                        travail.titre(),
                        travail.motValeur(),
                        travail.intro(),
                        travail.bouton1(),
                        travail.bouton2(),
                        travail.photoId()),
                accroche.contenuPublie().photoId(),
                accroche.getModifiePar() == null ? null : nomsParId.get(accroche.getModifiePar()),
                accroche.getModifieLe(),
                accroche.getPubliePar() == null ? null : nomsParId.get(accroche.getPubliePar()),
                accroche.getPublieLe(),
                champsArVides,
                new AccrocheAdmin.Completude(completude.remplis(), completude.total()));
    }
}
