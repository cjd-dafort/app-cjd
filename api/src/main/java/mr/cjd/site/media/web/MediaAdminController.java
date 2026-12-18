package mr.cjd.site.media.web;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.api.MediaStorage;
import mr.cjd.site.media.domain.Crop;
import mr.cjd.site.media.domain.Media;
import mr.cjd.site.media.domain.MediaModification;
import mr.cjd.site.media.domain.MediaService;
import mr.cjd.site.media.domain.MediaVariant;
import mr.cjd.site.media.domain.Slot;
import mr.cjd.site.media.web.dto.MediaAdmin;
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
@RequestMapping("/api/admin/media")
class MediaAdminController {

    /** Taille de la version servie à l'aperçu du sélecteur et du recadrage. */
    private static final int PREVIEW_WIDTH = 960;

    private final MediaService service;
    private final MediaStorage storage;
    private final UserNames names;

    MediaAdminController(MediaService service, MediaStorage storage, UserNames names) {
        this.service = service;
        this.storage = storage;
        this.names = names;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<MediaAdmin> send(
            @AuthenticationPrincipal CurrentUser actor,
            @RequestParam("file") MultipartFile file,
            @RequestParam("slot") Slot slot) {
        var media = service.send(file::getBytes, file.getOriginalFilename(), slot, actor);
        return ResponseEntity.created(URI.create("/api/admin/media/" + media.getId()))
                .body(toDto(media));
    }

    /**
     * Modifie les descriptions et les recadrages ({@code crop}, et {@code featuredCrop} pour une action, SPEC 003.1). Le corps est lu en JSON brut : un champ absent n'est pas
     * modifié, un champ {@code null} vide la valeur (ce qu'un {@code record} ne sait pas distinguer).
     */
    @PatchMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    MediaAdmin update(@AuthenticationPrincipal CurrentUser actor, @PathVariable UUID id, @RequestBody JsonNode body) {
        return toDto(service.update(id, readModification(body), actor));
    }

    private static MediaModification readModification(JsonNode body) {
        if (body == null
                || !body.isObject()
                || !body.has("version")
                || !body.get("version").isIntegralNumber()) {
            throw new ApiError(
                    HttpStatus.BAD_REQUEST,
                    "Requête invalide",
                    "La version du média est obligatoire.",
                    null,
                    List.of(new ApiError.FieldError("version", "La version du média est obligatoire.")));
        }
        return new MediaModification(
                body.get("version").intValue(),
                body.has("crop"),
                readCrop(body.get("crop"), "crop"),
                body.has("featuredCrop"),
                readCrop(body.get("featuredCrop"), "featuredCrop"),
                body.has("altFr"),
                textOrNull(body, "altFr"),
                body.has("altAr"),
                textOrNull(body, "altAr"));
    }

    /**
     * Zone `{x, y, w, h}` ou `null` (rétablit le recadrage centré) ; toute autre forme est refusée avec une erreur sur
     * {@code field} ({@code crop} ou {@code featuredCrop}, SPEC 003.1).
     */
    private static Crop readCrop(JsonNode zone, String field) {
        if (zone == null || zone.isNull()) {
            return null;
        }
        for (var coordinate : List.of("x", "y", "w", "h")) {
            if (!zone.isObject()
                    || !zone.has(coordinate)
                    || !zone.get(coordinate).isIntegralNumber()
                    || !zone.get(coordinate).canConvertToInt()) {
                throw new ApiError(
                        HttpStatus.UNPROCESSABLE_CONTENT,
                        "Recadrage invalide",
                        "La zone choisie est invalide.",
                        null,
                        List.of(new ApiError.FieldError(field, "La zone choisie est invalide.")));
            }
        }
        return new Crop(
                zone.get("x").intValue(),
                zone.get("y").intValue(),
                zone.get("w").intValue(),
                zone.get("h").intValue());
    }

    private static String textOrNull(JsonNode body, String field) {
        var value = body.get(field);
        if (value == null || value.isNull()) {
            return null;
        }
        if (!value.isString()) {
            throw new ApiError(
                    HttpStatus.BAD_REQUEST,
                    "Requête invalide",
                    "Le champ " + field + " doit être un texte.",
                    null,
                    List.of(new ApiError.FieldError(field, "Ce champ doit être un texte.")));
        }
        return value.stringValue();
    }

    /** Supprime un média inutilisé ; 409 avec la liste des contenus qui l'utilisent sinon. */
    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@AuthenticationPrincipal CurrentUser actor, @PathVariable UUID id) {
        service.delete(id, actor);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}")
    MediaAdmin read(@PathVariable UUID id) {
        return toDto(service.read(id));
    }

    /** La photo entière en JPEG de 960 px, réservée aux utilisateurs connectés (choix de la zone du recadrage). */
    @GetMapping(value = "/{id}/preview", produces = MediaType.IMAGE_JPEG_VALUE)
    ResponseEntity<byte[]> preview(@PathVariable UUID id) throws IOException {
        try (var stream = service.previewComplete(id)) {
            return ResponseEntity.ok()
                    .cacheControl(CacheControl.maxAge(Duration.ofDays(1)).cachePrivate())
                    .body(stream.readAllBytes());
        }
    }

    private MediaAdmin toDto(Media media) {
        var variants = media.getVariants().stream()
                .map(v -> new MediaAdmin.AdminVariant(
                        v.width(),
                        v.height(),
                        v.format(),
                        storage.urlPublic(v.key()).toString(),
                        v.weight()))
                .toList();
        var author = names.names(List.of(media.getUploadedBy())).getOrDefault(media.getUploadedBy(), "");
        return new MediaAdmin(
                media.getId(),
                media.getOriginalName(),
                media.getTypeMime(),
                media.getSlot().name(),
                media.getSlot().ratio().toString(),
                media.getSlot().featuredRatio().map(Object::toString).orElse(null),
                media.getWidth(),
                media.getHeight(),
                media.getWeight(),
                media.getCrop(),
                media.getFeaturedCrop(),
                media.getRevision(),
                variants,
                preview(media),
                media.isSvg() ? null : "/api/admin/media/" + media.getId() + "/preview",
                media.getAltFr(),
                media.getAltAr(),
                empty(media.getAltFr()),
                empty(media.getAltAr()),
                author,
                media.getCreatedAt(),
                media.getVersion());
    }

    /** JPEG le plus large ne dépassant pas 960 px (ou le plus petit disponible) ; le SVG lui-même pour un logo vectoriel. */
    private String preview(Media media) {
        if (media.isSvg()) {
            return storage.urlPublic(media.getVariants().get(0).key()).toString();
        }
        var jpeg = media.getVariants().stream()
                .filter(v -> v.format().equals("jpg"))
                .toList();
        var chosen = jpeg.stream()
                .filter(v -> v.width() <= PREVIEW_WIDTH)
                .max(Comparator.comparingInt(MediaVariant::width))
                .orElseGet(() -> jpeg.stream()
                        .min(Comparator.comparingInt(MediaVariant::width))
                        .orElseThrow());
        return storage.urlPublic(chosen.key()).toString();
    }

    private static boolean empty(String text) {
        return text == null || text.isBlank();
    }
}
