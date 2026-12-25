package mr.cjd.site.reports.web;

import java.io.IOException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.reports.domain.GrantAllocationService;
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

    private static final MediaType XLSX =
            new MediaType("application", "vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    /** Un seul PDF dessiné à la fois : chaque page occupe une grande image en mémoire (revue de sécurité). */
    private final Semaphore drawing = new Semaphore(1);

    record AllocationBatch(List<UUID> transactionIds) {}

    private final GrantService service;
    private final GrantReportService reports;
    private final GrantAllocationService allocations;
    private final Clock clock;

    GrantController(GrantService service, GrantReportService reports, GrantAllocationService allocations, Clock clock) {
        this.allocations = allocations;
        this.service = service;
        this.reports = reports;
        this.clock = clock;
    }

    /** Rapport bailleur (US3.1). */
    @GetMapping("/{id}/report")
    GrantReportDto report(@PathVariable UUID id) {
        return GrantReportDto.of(reports.report(id));
    }

    /** Rapport à remettre au bailleur (SPEC 015.1, US4), inscrit au journal d'activité. */
    @GetMapping("/{id}/report.pdf")
    ResponseEntity<byte[]> pdf(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        // Permis pris avant la transaction : une demande en attente ne retient pas de connexion à la base.
        try {
            if (!drawing.tryAcquire(5, TimeUnit.SECONDS)) {
                throw ApiError.tooManyRequests(5);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw ApiError.tooManyRequests(5);
        }
        try {
            return attachment("pdf", MediaType.APPLICATION_PDF, reports.exportPdf(id, actor.id()));
        } finally {
            drawing.release();
        }
    }

    @GetMapping("/{id}/report.xlsx")
    ResponseEntity<byte[]> workbook(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        return attachment("xlsx", XLSX, reports.exportWorkbook(id, actor.id()));
    }

    private ResponseEntity<byte[]> attachment(String extension, MediaType type, byte[] content) {
        return ResponseEntity.ok()
                .contentType(type)
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("rapport-subvention-" + LocalDate.now(clock) + "." + extension)
                                .build()
                                .toString())
                .body(content);
    }

    /** Opérations de la caisse que « Rattacher » propose (SPEC 015.1, US3-1). */
    @GetMapping("/{id}/allocatable")
    GrantAllocationService.Choices allocatable(
            @PathVariable UUID id,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String type,
            @RequestParam(defaultValue = "false") boolean allDates) {
        return allocations.allocatable(id, q, type, allDates);
    }

    /** Rattache les opérations cochées, toutes ou aucune ; renvoie le rapport à jour (SPEC 015.1, US3-2). */
    @PostMapping("/{id}/allocations")
    GrantReportDto allocate(
            @PathVariable UUID id, @RequestBody AllocationBatch body, @AuthenticationPrincipal CurrentUser actor) {
        return GrantReportDto.of(allocations.allocate(id, body.transactionIds(), actor.id()));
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

    @PutMapping(path = "/{id}/agreement", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    GrantDto attach(
            @PathVariable UUID id, @RequestParam("file") MultipartFile file, @AuthenticationPrincipal CurrentUser actor)
            throws IOException {
        if (file == null || file.isEmpty()) {
            throw new ApiError(HttpStatus.BAD_REQUEST, "Fichier manquant", "Joignez la convention en PDF");
        }
        return GrantDto.of(service.attachAgreement(id, file.getBytes(), actor.id()));
    }

    /**
     * Convention : jamais mise en cache, type non devinable par le navigateur, ouverte dans un bac à sable (CSP
     * `sandbox`) : un PDF piégé n'agit pas sur l'origine du backoffice (revue sécurité).
     */
    @GetMapping("/{id}/agreement")
    ResponseEntity<InputStreamResource> agreement(@PathVariable UUID id) {
        var grant = service.find(id);
        var content = service.readAgreement(grant);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .contentLength(grant.getAgreementSize())
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "sandbox")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline()
                                .filename("convention-" + id + ".pdf")
                                .build()
                                .toString())
                .body(new InputStreamResource(content));
    }
}
