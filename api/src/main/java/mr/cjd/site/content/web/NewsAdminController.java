package mr.cjd.site.content.web;

import jakarta.validation.Valid;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.domain.NewsExportService;
import mr.cjd.site.content.domain.NewsItem;
import mr.cjd.site.content.domain.NewsMarkdown;
import mr.cjd.site.content.domain.NewsService;
import mr.cjd.site.content.web.dto.MarkdownPreview;
import mr.cjd.site.content.web.dto.NewsAdmin;
import mr.cjd.site.content.web.dto.NewsExportInput;
import mr.cjd.site.content.web.dto.NewsInput;
import mr.cjd.site.content.web.dto.ScheduleRequest;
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

/** Actualités, pour les administrateurs et les éditeurs (contrat : contracts/news-api.yaml). */
@RestController
@RequestMapping("/api/admin/news")
@PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
class NewsAdminController {

    private final NewsService service;
    private final NewsExportService exports;

    NewsAdminController(NewsService service, NewsExportService exports) {
        this.service = service;
        this.exports = exports;
    }

    @GetMapping
    java.util.List<NewsAdmin> list() {
        return service.list().stream().map(this::toDto).toList();
    }

    @GetMapping("/{id}")
    NewsAdmin read(@PathVariable UUID id) {
        return toDto(service.read(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    NewsAdmin create(@AuthenticationPrincipal CurrentUser actor, @RequestBody NewsInput input) {
        return toDto(service.create(input.content(), actor.id()));
    }

    @PutMapping("/{id}")
    NewsAdmin save(@AuthenticationPrincipal CurrentUser actor, @PathVariable UUID id, @RequestBody NewsInput input) {
        return toDto(service.save(id, input.version() == null ? -1 : input.version(), input.content(), actor.id()));
    }

    @PostMapping("/{id}/publish")
    NewsAdmin publish(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody VersionRequest request) {
        return toDto(service.publish(id, request.version(), actor.id()));
    }

    @PostMapping("/{id}/schedule")
    NewsAdmin schedule(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody ScheduleRequest request) {
        return toDto(service.schedule(id, request.version(), request.scheduledFor(), actor.id()));
    }

    @PostMapping("/{id}/unschedule")
    NewsAdmin unschedule(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody VersionRequest request) {
        return toDto(service.unschedule(id, request.version(), actor.id()));
    }

    @PostMapping("/{id}/discard-draft")
    NewsAdmin discardDraft(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody VersionRequest request) {
        return toDto(service.discardDraft(id, request.version(), actor.id()));
    }

    @PostMapping("/{id}/unpublish")
    NewsAdmin unpublish(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody VersionRequest request) {
        return toDto(service.unpublish(id, request.version(), actor.id()));
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@AuthenticationPrincipal CurrentUser actor, @PathVariable UUID id) {
        service.delete(id, actor.id());
        return ResponseEntity.noContent().build();
    }

    /** Ce que WhatsApp et Facebook montreront de la version de travail ; {@code lang} : « fr » ou « ar ». */
    @GetMapping("/{id}/share-preview")
    ResponseEntity<NewsService.SharePreview> sharePreview(
            @PathVariable UUID id, @RequestParam(required = false) String lang) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(service.sharePreview(id, Language.since(lang)));
    }

    /** Rendu du texte enrichi, identique à celui du site (FR-004). */
    @PostMapping("/preview-body")
    MarkdownPreview.Response previewBody(@Valid @RequestBody MarkdownPreview.Request request) {
        return new MarkdownPreview.Response(NewsMarkdown.render(request.markdown()));
    }

    /** Liste affichée au format Excel ou PDF (SPEC 032, planche BO-PC-Actions). */
    @PostMapping("/export.xlsx")
    ResponseEntity<byte[]> workbook(
            @AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody NewsExportInput input) {
        return file(
                exports.export(input.ids(), NewsExportService.Format.EXCEL, actor.id()),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    }

    @PostMapping("/export.pdf")
    ResponseEntity<byte[]> pdf(@AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody NewsExportInput input) {
        return file(exports.export(input.ids(), NewsExportService.Format.PDF, actor.id()), "application/pdf");
    }

    private static ResponseEntity<byte[]> file(NewsExportService.Export export, String type) {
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

    private NewsAdmin toDto(NewsItem item) {
        var working = item.workingVersion();
        var thumbnail = service.thumbnail(working.coverId());
        return new NewsAdmin(
                item.getId(),
                item.getVersion(),
                item.getStatus(),
                item.getSlug(),
                item.slugLocked(),
                item.hasDraft(),
                new NewsInput(
                        null,
                        working.coverId(),
                        working.displayDate(),
                        working.title(),
                        working.summary(),
                        working.body()),
                thumbnail == null
                        ? null
                        : new NewsAdmin.Cover(thumbnail.src(), thumbnail.missingAlt() ? null : thumbnail.alt()),
                item.getScheduledFor(),
                item.getPublishedAt(),
                service.nameOf(item.getCreatedBy()),
                service.nameOf(item.getUpdatedBy()),
                item.getUpdatedAt(),
                working.emptyArFields());
    }
}
