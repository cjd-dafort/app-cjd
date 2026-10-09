package mr.cjd.site.medias.web;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.NomsUtilisateurs;
import mr.cjd.site.auth.api.UtilisateurActuel;
import mr.cjd.site.commun.ErreurApi;
import mr.cjd.site.medias.api.StockageMedias;
import mr.cjd.site.medias.domaine.Emplacement;
import mr.cjd.site.medias.domaine.Media;
import mr.cjd.site.medias.domaine.MediasService;
import mr.cjd.site.medias.domaine.ModificationMedia;
import mr.cjd.site.medias.domaine.Recadrage;
import mr.cjd.site.medias.domaine.VarianteMedia;
import mr.cjd.site.medias.web.dto.MediaAdmin;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.JsonNode;

/** Envoi, lecture, modification et suppression des médias (ouvert aux administrateurs et aux éditeurs, FR-012). */
@RestController
@RequestMapping("/api/admin/medias")
class MediasAdminController {

    /** Taille de la version servie à l'aperçu du sélecteur et du recadrage. */
    private static final int LARGEUR_APERCU = 960;

    private final MediasService service;
    private final StockageMedias stockage;
    private final NomsUtilisateurs noms;

    MediasAdminController(MediasService service, StockageMedias stockage, NomsUtilisateurs noms) {
        this.service = service;
        this.stockage = stockage;
        this.noms = noms;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<MediaAdmin> envoyer(
            @AuthenticationPrincipal UtilisateurActuel acteur,
            @RequestParam("fichier") MultipartFile fichier,
            @RequestParam("emplacement") Emplacement emplacement) {
        var media = service.envoyer(fichier::getBytes, fichier.getOriginalFilename(), emplacement, acteur);
        return ResponseEntity.created(URI.create("/api/admin/medias/" + media.getId()))
                .body(versDto(media));
    }

    /**
     * Modifie les descriptions et, plus tard, le recadrage. Le corps est lu en JSON brut : un champ absent n'est pas
     * modifié, un champ {@code null} vide la valeur (ce qu'un {@code record} ne sait pas distinguer).
     */
    @PatchMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    MediaAdmin modifier(
            @AuthenticationPrincipal UtilisateurActuel acteur, @PathVariable UUID id, @RequestBody JsonNode corps) {
        return versDto(service.modifier(id, lireModification(corps), acteur));
    }

    private static ModificationMedia lireModification(JsonNode corps) {
        if (corps == null
                || !corps.isObject()
                || !corps.has("version")
                || !corps.get("version").isIntegralNumber()) {
            throw new ErreurApi(
                    HttpStatus.BAD_REQUEST,
                    "Requête invalide",
                    "La version du média est obligatoire.",
                    null,
                    List.of(new ErreurApi.ErreurChamp("version", "La version du média est obligatoire.")));
        }
        return new ModificationMedia(
                corps.get("version").intValue(),
                corps.has("recadrage"),
                lireRecadrage(corps.get("recadrage")),
                corps.has("altFr"),
                texteOuNul(corps, "altFr"),
                corps.has("altAr"),
                texteOuNul(corps, "altAr"));
    }

    /** Zone `{x, y, l, h}` ou `null` (rétablit le recadrage centré) ; toute autre forme est refusée. */
    private static Recadrage lireRecadrage(JsonNode zone) {
        if (zone == null || zone.isNull()) {
            return null;
        }
        for (var champ : List.of("x", "y", "l", "h")) {
            if (!zone.isObject() || !zone.has(champ) || !zone.get(champ).isIntegralNumber()) {
                throw new ErreurApi(
                        HttpStatus.UNPROCESSABLE_CONTENT,
                        "Recadrage invalide",
                        "La zone choisie est invalide.",
                        null,
                        List.of(new ErreurApi.ErreurChamp("recadrage", "La zone choisie est invalide.")));
            }
        }
        return new Recadrage(
                zone.get("x").intValue(),
                zone.get("y").intValue(),
                zone.get("l").intValue(),
                zone.get("h").intValue());
    }

    private static String texteOuNul(JsonNode corps, String champ) {
        var valeur = corps.get(champ);
        if (valeur == null || valeur.isNull()) {
            return null;
        }
        if (!valeur.isString()) {
            throw new ErreurApi(
                    HttpStatus.BAD_REQUEST,
                    "Requête invalide",
                    "Le champ " + champ + " doit être un texte.",
                    null,
                    List.of(new ErreurApi.ErreurChamp(champ, "Ce champ doit être un texte.")));
        }
        return valeur.stringValue();
    }

    /** Supprime un média inutilisé ; 409 avec la liste des contenus qui l'utilisent sinon. */
    @DeleteMapping("/{id}")
    ResponseEntity<Void> supprimer(@AuthenticationPrincipal UtilisateurActuel acteur, @PathVariable UUID id) {
        service.supprimer(id, acteur);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}")
    MediaAdmin lire(@PathVariable UUID id) {
        return versDto(service.lire(id));
    }

    /** La photo entière en JPEG de 960 px, réservée aux utilisateurs connectés (choix de la zone du recadrage). */
    @GetMapping(value = "/{id}/apercu", produces = MediaType.IMAGE_JPEG_VALUE)
    ResponseEntity<byte[]> apercu(@PathVariable UUID id) throws IOException {
        try (var flux = service.apercuComplet(id)) {
            return ResponseEntity.ok()
                    .cacheControl(CacheControl.maxAge(Duration.ofDays(1)).cachePrivate())
                    .body(flux.readAllBytes());
        }
    }

    private MediaAdmin versDto(Media media) {
        var variantes = media.getVariantes().stream()
                .map(v -> new MediaAdmin.VarianteAdmin(
                        v.largeur(),
                        v.hauteur(),
                        v.format(),
                        stockage.urlPublique(v.cle()).toString(),
                        v.poids()))
                .toList();
        var auteur = noms.noms(List.of(media.getTeleversePar())).getOrDefault(media.getTeleversePar(), "");
        return new MediaAdmin(
                media.getId(),
                media.getNomOrigine(),
                media.getTypeMime(),
                media.getEmplacement().name(),
                media.getEmplacement().ratio(),
                media.getLargeur(),
                media.getHauteur(),
                media.getPoids(),
                media.getRecadrage(),
                media.getRevision(),
                variantes,
                apercu(media),
                media.estSvg() ? null : "/api/admin/medias/" + media.getId() + "/apercu",
                media.getAltFr(),
                media.getAltAr(),
                vide(media.getAltFr()),
                vide(media.getAltAr()),
                auteur,
                media.getCreatedAt(),
                media.getVersion());
    }

    /** JPEG le plus large ne dépassant pas 960 px (ou le plus petit disponible) ; le SVG lui-même pour un logo vectoriel. */
    private String apercu(Media media) {
        if (media.estSvg()) {
            return stockage.urlPublique(media.getVariantes().get(0).cle()).toString();
        }
        var jpeg = media.getVariantes().stream()
                .filter(v -> v.format().equals("jpg"))
                .toList();
        var choisie = jpeg.stream()
                .filter(v -> v.largeur() <= LARGEUR_APERCU)
                .max(Comparator.comparingInt(VarianteMedia::largeur))
                .orElseGet(() -> jpeg.stream()
                        .min(Comparator.comparingInt(VarianteMedia::largeur))
                        .orElseThrow());
        return stockage.urlPublique(choisie.cle()).toString();
    }

    private static boolean vide(String texte) {
        return texte == null || texte.isBlank();
    }
}
