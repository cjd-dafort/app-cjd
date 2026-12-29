package mr.cjd.site.content.web;

import jakarta.validation.Valid;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.domain.Action;
import mr.cjd.site.content.domain.ActionContent;
import mr.cjd.site.content.domain.ActionExportService;
import mr.cjd.site.content.domain.ActionService;
import mr.cjd.site.content.web.dto.ActionAdmin;
import mr.cjd.site.content.web.dto.ActionExportInput;
import mr.cjd.site.content.web.dto.ActionInput;
import mr.cjd.site.content.web.dto.ActionList;
import mr.cjd.site.content.web.dto.ActionPublicationResult;
import mr.cjd.site.content.web.dto.FeaturedRequest;
import mr.cjd.site.content.web.dto.FeaturedResult;
import mr.cjd.site.content.web.dto.OrderRequest;
import mr.cjd.site.content.web.dto.PreviewLink;
import mr.cjd.site.content.web.dto.PublicationResult;
import mr.cjd.site.content.web.dto.RestoreResult;
import mr.cjd.site.content.web.dto.RevisionPage;
import mr.cjd.site.content.web.dto.RevisionView;
import mr.cjd.site.content.web.dto.VersionRequest;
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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Actions du club, pour les administrateurs et les éditeurs (contrat : contracts/actions-api.yaml). */
@RestController
@RequestMapping("/api/admin/actions")
@PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
class ActionAdminController {

    private final ActionService service;
    private final UserNames names;
    private final ActionExportService exports;

    ActionAdminController(ActionService service, UserNames names, ActionExportService exports) {
        this.exports = exports;
        this.service = service;
        this.names = names;
    }

    @GetMapping
    ActionList list(@AuthenticationPrincipal CurrentUser actor) {
        var all = service.list();
        var authors = new HashSet<UUID>();
        all.forEach(a -> {
            if (a.getUpdatedBy() != null) {
                authors.add(a.getUpdatedBy());
            }
        });
        var namesById = names.names(authors);
        var items = new ArrayList<ActionList.Item>();
        for (var action : all) {
            var working = action.workingVersion();
            var completeness = working.arCompleteness();
            var thumbnail = service.thumbnail(working.photoId());
            items.add(new ActionList.Item(
                    action.getId(),
                    working.title().fr(),
                    working.place().fr(),
                    working.date(),
                    action.groupYear(),
                    action.getPosition(),
                    action.isOnline() && action.contentPublished().featured(),
                    action.getStatus(),
                    completeness.filled() < completeness.total()
                            || !working.emptyArFields().isEmpty(),
                    thumbnail == null ? null : thumbnail.src(),
                    action.getUpdatedBy() == null ? null : namesById.get(action.getUpdatedBy()),
                    action.getUpdatedAt()));
        }
        var years = service.schoolYears().stream()
                .map(y -> new ActionList.Year(y.start(), y.label()))
                .toList();
        return new ActionList(years, service.currentSchoolYear().start(), actor.admin(), items);
    }

    @GetMapping("/{id}")
    ActionAdmin read(@PathVariable UUID id) {
        return toDto(service.read(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ActionAdmin create(@AuthenticationPrincipal CurrentUser actor, @RequestBody ActionInput input) {
        return toDto(service.create(input.content(), actor.id()));
    }

    @PutMapping("/{id}")
    ActionAdmin save(
            @AuthenticationPrincipal CurrentUser actor, @PathVariable UUID id, @RequestBody ActionInput input) {
        return toDto(service.save(id, input.version() == null ? -1 : input.version(), input.content(), actor.id()));
    }

    @PostMapping("/{id}/publish")
    ActionPublicationResult publish(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody VersionRequest request) {
        var publication = service.publish(id, request.version(), actor.id());
        var warnings = new ArrayList<PublicationResult.Warning>();
        for (var field : publication.action().workingVersion().emptyArFields()) {
            warnings.add(new PublicationResult.Warning(
                    field,
                    "Version arabe incomplète : « " + ActionContent.labelOf(field) + " » n'a pas de version arabe."));
        }
        return new ActionPublicationResult(toDto(publication.action()), warnings, publication.unfeatured());
    }

    /** Mise à la une, appliquée directement au site si l'action est en ligne (SPEC 006.3). */
    @PutMapping("/{id}/featured")
    FeaturedResult feature(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody FeaturedRequest request) {
        var result = service.defineFeatured(id, request.version(), request.featured(), actor.id());
        return new FeaturedResult(toDto(result.action()), result.unfeatured());
    }

    @PostMapping("/{id}/unpublish")
    ActionAdmin unpublish(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody VersionRequest request) {
        return toDto(service.unpublish(id, request.version(), actor.id()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    ResponseEntity<Void> delete(@AuthenticationPrincipal CurrentUser actor, @PathVariable UUID id) {
        service.delete(id, actor.id());
        return ResponseEntity.noContent().build();
    }

    /** Versions d'une action, de la plus récente à la plus ancienne, 20 par page (SPEC 006.2). */
    @GetMapping("/{id}/revisions")
    RevisionPage revisions(@PathVariable UUID id, @RequestParam(required = false) UUID before) {
        var page = service.history(id, before);
        var authors = new HashSet<UUID>();
        page.items().forEach(e -> {
            if (e.revision().getCreatedBy() != null) {
                authors.add(e.revision().getCreatedBy());
            }
        });
        var namesById = names.names(authors);
        var items = page.items().stream()
                .map(e -> new RevisionView(
                        e.revision().getId(),
                        e.revision().getKind(),
                        e.role(),
                        e.restorable(),
                        e.firstPublication(),
                        e.initial(),
                        e.restoredFromDate(),
                        e.revision().getCreatedAt(),
                        e.revision().getCreatedBy() == null
                                ? null
                                : namesById.get(e.revision().getCreatedBy()),
                        e.changes(),
                        summary(e.revision().getContent())))
                .toList();
        return new RevisionPage(items, page.hasMore());
    }

    private static RevisionView.Summary summary(ActionContent content) {
        return new RevisionView.Summary(
                content.title() == null ? null : content.title().fr(),
                content.title() == null ? null : content.title().ar(),
                content.photoId() != null,
                content.results() == null ? 0 : content.results().size());
    }

    /** Recopie une ancienne version dans la version de travail ; rien n'est publié (SPEC 006.2). */
    @PostMapping("/{id}/revisions/{revisionId}/restore")
    RestoreResult restore(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @PathVariable UUID revisionId,
            @Valid @RequestBody VersionRequest request) {
        var restoration = service.restore(id, revisionId, request.version(), actor.id());
        var warnings = restoration.photoMissing()
                ? List.of(
                        new RestoreResult.Warning(
                                "PHOTO_MISSING",
                                "La photo de cette version n'est plus dans la médiathèque : choisissez-en une avant de publier."))
                : List.<RestoreResult.Warning>of();
        return new RestoreResult(toDto(restoration.action()), restoration.unchanged(), warnings);
    }

    /** Liste affichée au format Excel ou PDF (SPEC 032, planche BO-PC-Actions). */
    @PostMapping("/export.xlsx")
    ResponseEntity<byte[]> workbook(
            @AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody ActionExportInput input) {
        return file(
                exports.export(input.ids(), ActionExportService.Format.EXCEL, actor.id()),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    }

    @PostMapping("/export.pdf")
    ResponseEntity<byte[]> pdf(
            @AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody ActionExportInput input) {
        return file(exports.export(input.ids(), ActionExportService.Format.PDF, actor.id()), "application/pdf");
    }

    private static ResponseEntity<byte[]> file(ActionExportService.Export export, String type) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(type))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename(export.fileName())
                                .build()
                                .toString())
                .cacheControl(CacheControl.noStore())
                .body(export.content());
    }

    @PutMapping("/order")
    ResponseEntity<Void> reorder(@AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody OrderRequest request) {
        service.reorder(request.schoolYear(), request.ids(), actor.id());
        return ResponseEntity.noContent().build();
    }

    /** Adresse d'aperçu (jeton de 10 minutes) ; jamais mise en cache. {@code lang} : « fr » ou « ar ». */
    @GetMapping("/{id}/preview")
    ResponseEntity<PreviewLink> preview(@PathVariable UUID id, @RequestParam(required = false) String lang) {
        var link = service.linkPreview(id, Language.since(lang));
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new PreviewLink(link.url(), link.expiresAt()));
    }

    private ActionAdmin toDto(Action action) {
        var updatedBy = action.getUpdatedBy() == null
                ? null
                : names.names(List.of(action.getUpdatedBy())).get(action.getUpdatedBy());
        var working = action.workingVersion();
        var thumbnail = service.thumbnail(working.photoId());
        var completeness = working.arCompleteness();
        return new ActionAdmin(
                action.getId(),
                action.getVersion(),
                action.getStatus(),
                new ActionInput(
                        null,
                        working.photoId(),
                        working.date(),
                        working.schoolYear(),
                        working.place(),
                        working.title(),
                        working.description(),
                        working.shortNote(),
                        working.featured(),
                        working.results()),
                thumbnail == null
                        ? null
                        : new ActionAdmin.Photo(thumbnail.src(), thumbnail.missingAlt() ? null : thumbnail.alt()),
                updatedBy,
                action.getUpdatedAt(),
                action.getPublishedAt(),
                working.emptyArFields(),
                new ActionAdmin.Completeness(completeness.filled(), completeness.total()));
    }
}
