package mr.cjd.site.parametres.web;

import jakarta.validation.Valid;
import java.io.IOException;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.auth.api.NomsUtilisateurs;
import mr.cjd.site.auth.api.UtilisateurActuel;
import mr.cjd.site.commun.ErreurApi;
import mr.cjd.site.commun.LimitesFichiers;
import mr.cjd.site.parametres.domaine.GroupeParametre;
import mr.cjd.site.parametres.domaine.NormaliseurTelephone;
import mr.cjd.site.parametres.domaine.Parametre;
import mr.cjd.site.parametres.domaine.ParametresService;
import mr.cjd.site.parametres.domaine.TypeParametre;
import mr.cjd.site.parametres.web.dto.GroupeAdmin;
import mr.cjd.site.parametres.web.dto.LotValeurs;
import mr.cjd.site.parametres.web.dto.ParametreAdmin;
import mr.cjd.site.parametres.web.dto.ParametresAdmin;
import mr.cjd.site.parametres.web.dto.ResultatEnregistrement;
import mr.cjd.site.parametres.web.dto.Resume;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Paramètres du site, réservés aux administrateurs (contrat : contracts/parametres-api.yaml). */
@RestController
@RequestMapping("/api/admin/parametres")
@PreAuthorize("hasRole('ADMIN')")
class ParametresAdminController {

    private final ParametresService service;
    private final NomsUtilisateurs noms;

    ParametresAdminController(ParametresService service, NomsUtilisateurs noms) {
        this.service = service;
        this.noms = noms;
    }

    @GetMapping
    ParametresAdmin lire() {
        var parametres = service.lire();
        var dtos = versDto(parametres);
        var groupes = new LinkedHashMap<GroupeParametre, List<ParametreAdmin>>();
        for (var groupe : GroupeParametre.values()) {
            groupes.put(groupe, new java.util.ArrayList<>());
        }
        for (int i = 0; i < parametres.size(); i++) {
            groupes.get(parametres.get(i).catalogue().groupe()).add(dtos.get(i));
        }
        return new ParametresAdmin(
                groupes.entrySet().stream()
                        .map(e -> new GroupeAdmin(e.getKey(), e.getValue()))
                        .toList(),
                service.champsACompleter());
    }

    /** Nombre de champs obligatoires à compléter, pour l'en-tête et le tableau de bord (FR-005). */
    @GetMapping("/resume")
    Resume resume() {
        return new Resume(service.champsACompleter());
    }

    @PutMapping
    ResultatEnregistrement enregistrer(
            @AuthenticationPrincipal UtilisateurActuel acteur, @Valid @RequestBody LotValeurs lot) {
        var resultat = service.enregistrer(lot.valeurs(), acteur.id());
        return new ResultatEnregistrement(
                versDto(resultat.modifies()),
                service.champsACompleter(),
                resultat.avertissements().stream()
                        .map(a -> new ResultatEnregistrement.AvertissementDto(a.champ(), a.message()))
                        .toList());
    }

    /** Remplace le logo (PNG ou JPEG, 2 Mo au plus) ; en cas de refus, le logo actuel est conservé. */
    @PostMapping(path = "/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ParametreAdmin televerserLogo(
            @AuthenticationPrincipal UtilisateurActuel acteur, @RequestParam("fichier") MultipartFile fichier) {
        // La limite multipart générale (15 Mo, SPEC 003) ne protège plus le logo : contrôle explicite à 2 Mo.
        if (fichier.getSize() > LimitesFichiers.LOGO.toBytes()) {
            throw ErreurApi.fichierTropGros(LimitesFichiers.LOGO);
        }
        try {
            return versDto(List.of(service.remplacerLogo(fichier.getBytes(), acteur.id())))
                    .get(0);
        } catch (IOException e) {
            throw new ErreurApi(HttpStatus.UNPROCESSABLE_CONTENT, "Logo invalide", "Le fichier n'a pas pu être lu.");
        }
    }

    private List<ParametreAdmin> versDto(Collection<Parametre> parametres) {
        var ids = parametres.stream()
                .map(Parametre::getModifiePar)
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toSet());
        var nomsParId = noms.noms(ids);
        return parametres.stream().map(p -> versDto(p, nomsParId)).toList();
    }

    private static ParametreAdmin versDto(Parametre p, java.util.Map<UUID, String> nomsParId) {
        var cle = p.catalogue();
        var affichage = cle.type() == TypeParametre.TELEPHONE ? NormaliseurTelephone.grouper(p.getValeur()) : null;
        return new ParametreAdmin(
                cle.cle(),
                cle.type(),
                cle.obligatoire(),
                cle.sensible(),
                p.getValeur(),
                affichage,
                cle.repere(),
                p.aCompleter(),
                p.getModifiePar() == null ? null : nomsParId.get(p.getModifiePar()),
                p.getModifieLe());
    }
}
