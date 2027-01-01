package mr.cjd.site.members.web;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.members.domain.DueReminderService;
import mr.cjd.site.members.domain.DueService;
import mr.cjd.site.members.domain.MemberCategory;
import mr.cjd.site.members.domain.MemberPhoto;
import mr.cjd.site.members.domain.MemberPhotoService;
import mr.cjd.site.members.domain.MemberRegistryExport;
import mr.cjd.site.members.domain.MemberService;
import mr.cjd.site.members.domain.MemberStatus;
import mr.cjd.site.members.web.dto.MemberDetail;
import mr.cjd.site.members.web.dto.MemberInput;
import mr.cjd.site.members.web.dto.MemberSummary;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Registre des membres (US1, US5, FR-007) : ADMIN et TREASURER ; anonymisation ADMIN. */
@RestController
@RequestMapping("/api/admin/members")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class MemberController {

    private final MemberService members;
    private final DueService dues;
    private final DueReminderService reminders;
    private final MemberPhotoService photos;

    private final MemberRegistryExport registry;

    MemberController(
            MemberService members,
            DueService dues,
            DueReminderService reminders,
            MemberPhotoService photos,
            MemberRegistryExport registry) {
        this.reminders = reminders;
        this.registry = registry;
        this.members = members;
        this.dues = dues;
        this.photos = photos;
    }

    @GetMapping
    List<MemberSummary> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) MemberStatus status,
            @RequestParam(required = false) MemberCategory category) {
        var statuses = dues.currentStatuses();
        return members.search(q, status, category).stream()
                .map(m -> MemberSummary.of(m, statuses.get(m.getId())))
                .toList();
    }

    /** Registre en classeur, réservé aux administrateurs (SPEC 014.1, FR-001) ; inscrit au journal. */
    @GetMapping("/export.xlsx")
    @PreAuthorize("hasRole('ADMIN')")
    ResponseEntity<byte[]> exportRegistry(
            @RequestParam(required = false) MemberStatus status,
            @RequestParam(required = false) MemberCategory category,
            @AuthenticationPrincipal CurrentUser actor) {
        return workbook(registry.export(status, category, actor.id()));
    }

    record ExportInput(List<UUID> ids) {}

    /** Export des lignes affichées : la sélection, sinon le résultat filtré ; réservé aux administrateurs. */
    @PostMapping("/export.xlsx")
    @PreAuthorize("hasRole('ADMIN')")
    ResponseEntity<byte[]> exportRows(@RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        if (input.ids() == null) {
            return exportRegistry(null, null, actor);
        }
        return workbook(registry.export(input.ids(), actor.id()));
    }

    private static ResponseEntity<byte[]> workbook(byte[] body) {
        return ResponseEntity.ok()
                .contentType(
                        MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("registre-membres.xlsx")
                                .build()
                                .toString())
                .cacheControl(CacheControl.noStore().cachePrivate())
                .body(body);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    MemberDetail create(@RequestBody MemberInput input, @AuthenticationPrincipal CurrentUser actor) {
        return detail(members.create(input.toInput(), actor.id()).getId());
    }

    @GetMapping("/{id}")
    MemberDetail read(@PathVariable UUID id) {
        return detail(id);
    }

    @PatchMapping("/{id}")
    MemberDetail edit(
            @PathVariable UUID id, @RequestBody MemberInput input, @AuthenticationPrincipal CurrentUser actor) {
        members.edit(id, input.toInput(), actor.id());
        return detail(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        members.delete(id, actor.id());
    }

    @PostMapping("/{id}/anonymize")
    @PreAuthorize("hasRole('ADMIN')")
    MemberDetail anonymize(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        members.anonymize(id, actor.id());
        return detail(id);
    }

    /** Données d'un membre, sur sa demande (droit d'accès, FR-007) ; inscrit au journal. */
    @GetMapping("/{id}/export")
    MemberDetail export(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        members.export(id, actor.id());
        return detail(id);
    }

    /** Photo de la carte (SPEC 021, FR-010 ; SPEC 021.2) : original privé et version cadrée en 4:5. */
    @PutMapping(path = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    MemberPhotoService.Status replacePhoto(
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file,
            @RequestParam int x,
            @RequestParam int y,
            @RequestParam int w,
            @RequestParam int h,
            @AuthenticationPrincipal CurrentUser actor)
            throws IOException {
        if (file == null || file.isEmpty()) {
            throw new ApiError(HttpStatus.BAD_REQUEST, "Fichier manquant", "Joignez une photo.");
        }
        return photos.replace(id, file.getBytes(), new MemberPhoto.Crop(x, y, w, h), actor.id());
    }

    @PutMapping("/{id}/photo/framing")
    MemberPhotoService.Status reframePhoto(
            @PathVariable UUID id, @RequestBody MemberPhoto.Crop crop, @AuthenticationPrincipal CurrentUser actor) {
        return photos.reframe(id, crop, actor.id());
    }

    @GetMapping("/{id}/photo/framing")
    MemberPhotoService.Framing photoFraming(@PathVariable UUID id) {
        return photos.framing(id);
    }

    @GetMapping("/{id}/photo")
    ResponseEntity<byte[]> photo(@PathVariable UUID id) {
        return jpeg(photos.read(id));
    }

    @GetMapping("/{id}/photo/original")
    ResponseEntity<byte[]> originalPhoto(@PathVariable UUID id) {
        return jpeg(photos.original(id));
    }

    @DeleteMapping("/{id}/photo")
    MemberPhotoService.Status removePhoto(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        return photos.remove(id, actor.id());
    }

    record UndoInput(int revision) {}

    @PostMapping("/{id}/photo/undo")
    MemberPhotoService.Status undoPhoto(
            @PathVariable UUID id, @RequestBody UndoInput input, @AuthenticationPrincipal CurrentUser actor) {
        return photos.undo(id, input.revision(), actor.id());
    }

    private static ResponseEntity<byte[]> jpeg(Optional<byte[]> photo) {
        return photo.map(bytes -> ResponseEntity.ok()
                        .contentType(MediaType.IMAGE_JPEG)
                        .cacheControl(CacheControl.noStore().cachePrivate())
                        .header("X-Content-Type-Options", "nosniff")
                        .body(bytes))
                .orElseThrow(
                        () -> new ApiError(HttpStatus.NOT_FOUND, "Photo introuvable", "Ce membre n'a pas de photo."));
    }

    private MemberDetail detail(UUID id) {
        return MemberDetail.of(members.find(id), dues.history(id), reminders.history(id));
    }
}
