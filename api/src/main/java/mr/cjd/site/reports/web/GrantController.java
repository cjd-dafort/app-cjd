package mr.cjd.site.reports.web;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.reports.domain.GrantReportService;
import mr.cjd.site.reports.domain.GrantService;
import mr.cjd.site.reports.web.dto.GrantDto;
import mr.cjd.site.reports.web.dto.GrantReportDto;
import org.springframework.core.io.InputStreamResource;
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
import org.springframework.web.multipart.MultipartFile;

/** Subventions (US2) : ADMIN et TREASURER. */
@RestController
@RequestMapping("/api/admin/grants")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class GrantController {

    record VersionOnly(Integer version) {}

    private final GrantService service;
    private final GrantReportService reports;
    private final Clock clock;

    GrantController(GrantService service, GrantReportService reports, Clock clock) {
        this.service = service;
        this.reports = reports;
        this.clock = clock;
    }

    /** Rapport bailleur (US3.1). */
    @GetMapping("/{id}/report")
    GrantReportDto report(@PathVariable UUID id) {
        return GrantReportDto.of(reports.report(id));
    }

    /** Opérations rattachées en CSV (US3.2), inscrit au journal d'activité. */
    @GetMapping("/{id}/report/export.csv")
    ResponseEntity<byte[]> export(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        var csv = reports.exportCsv(id, actor.id());
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("rapport-subvention-" + LocalDate.now(clock) + ".csv")
                                .build()
                                .toString())
                .body(csv);
    }

    @GetMapping
    List<GrantDto> list(@RequestParam(required = false) String status) {
        return service.list(status).stream().map(GrantDto::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    GrantDto create(@RequestBody GrantService.Input input, @AuthenticationPrincipal CurrentUser actor) {
        return GrantDto.of(service.create(input, actor.id()));
    }

    @GetMapping("/{id}")
    GrantDto get(@PathVariable UUID id) {
        return GrantDto.of(service.view(id));
    }

    @PutMapping("/{id}")
    GrantDto update(
            @PathVariable UUID id, @RequestBody GrantService.Input input, @AuthenticationPrincipal CurrentUser actor) {
        return GrantDto.of(service.update(id, input, actor.id()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(
            @PathVariable UUID id,
            @RequestParam(required = false) Integer version,
            @AuthenticationPrincipal CurrentUser actor) {
        service.delete(id, version, actor.id());
    }

    @PostMapping("/{id}/close")
    GrantDto close(@PathVariable UUID id, @RequestBody VersionOnly body, @AuthenticationPrincipal CurrentUser actor) {
        return GrantDto.of(service.close(id, body.version(), actor.id()));
    }

    @PostMapping("/{id}/reopen")
    GrantDto reopen(@PathVariable UUID id, @RequestBody VersionOnly body, @AuthenticationPrincipal CurrentUser actor) {
        return GrantDto.of(service.reopen(id, body.version(), actor.id()));
    }

    @PutMapping(path = "/{id}/agreement", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    GrantDto attach(
            @PathVariable UUID id, @RequestParam("file") MultipartFile file, @AuthenticationPrincipal CurrentUser actor)
            throws IOException {
        if (file == null || file.isEmpty()) {
            throw new ApiError(HttpStatus.BAD_REQUEST, "Fichier manquant", "Joignez la convention en PDF");
        }
        return GrantDto.of(service.attachAgreement(id, file.getBytes(), actor.id()));
    }

    /** Convention : jamais mise en cache, type non devinable par le navigateur. */
    @GetMapping("/{id}/agreement")
    ResponseEntity<InputStreamResource> agreement(@PathVariable UUID id) {
        var grant = service.find(id);
        var content = service.readAgreement(grant);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .contentLength(grant.getAgreementSize())
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline()
                                .filename("convention-" + id + ".pdf")
                                .build()
                                .toString())
                .body(new InputStreamResource(content));
    }
}
