package mr.cjd.site.members.web;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.members.domain.DuePaymentService;
import mr.cjd.site.members.domain.DueService;
import mr.cjd.site.members.domain.DueStatus;
import mr.cjd.site.members.domain.DuesChangedException;
import mr.cjd.site.members.domain.MemberCategory;
import mr.cjd.site.members.web.dto.DueDtos;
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

/** Suivi, exceptions et paiements : ADMIN et TREASURER ; annulation d'un paiement ADMIN. Barème : DueScaleController. */
@RestController
@RequestMapping("/api/admin/dues")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class DueController {

    private final DueService service;
    private final DuePaymentService payments;

    DueController(DueService service, DuePaymentService payments) {
        this.service = service;
        this.payments = payments;
    }

    @GetMapping
    DueDtos.Overview overview(
            @RequestParam(required = false) Integer fiscalYear,
            @RequestParam(required = false) DueStatus status,
            @RequestParam(required = false) MemberCategory category) {
        return DueDtos.Overview.of(service.overview(year(fiscalYear), status, category));
    }

    @GetMapping("/export.csv")
    ResponseEntity<byte[]> export(
            @RequestParam(required = false) Integer fiscalYear,
            @RequestParam(required = false) DueStatus status,
            @RequestParam(required = false) MemberCategory category,
            @RequestParam(defaultValue = "false") boolean behind,
            @AuthenticationPrincipal CurrentUser actor) {
        int year = year(fiscalYear);
        return csv(year, service.export(year, status, category, behind, actor.id()));
    }

    record ExportInput(Integer fiscalYear, List<UUID> ids) {}

    /** Export des lignes affichées sur ordinateur : la sélection, sinon le résultat filtré. */
    @PostMapping("/export.csv")
    ResponseEntity<byte[]> exportRows(@RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        int year = year(input.fiscalYear());
        return csv(year, service.export(year, input.ids(), actor.id()));
    }

    private static ResponseEntity<byte[]> csv(int year, byte[] body) {
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("cotisations-" + new FiscalYear(year).label() + ".csv")
                                .build()
                                .toString())
                .body(body);
    }

    @PutMapping("/{memberId}/{fiscalYear}/exception")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void setException(
            @PathVariable UUID memberId,
            @PathVariable int fiscalYear,
            @RequestBody DueDtos.ExceptionInput input,
            @AuthenticationPrincipal CurrentUser actor) {
        service.setException(memberId, fiscalYear, input.amount(), input.reason(), actor.id());
    }

    @DeleteMapping("/{memberId}/{fiscalYear}/exception")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void clearException(
            @PathVariable UUID memberId, @PathVariable int fiscalYear, @AuthenticationPrincipal CurrentUser actor) {
        service.clearException(memberId, fiscalYear, actor.id());
    }

    @GetMapping("/{memberId}/{fiscalYear}")
    DueDtos.Line line(@PathVariable UUID memberId, @PathVariable int fiscalYear) {
        return DueDtos.Line.of(service.memberLine(memberId, fiscalYear));
    }

    @PostMapping("/{memberId}/{fiscalYear}/payments")
    @ResponseStatus(HttpStatus.CREATED)
    DueDtos.Recorded pay(
            @PathVariable UUID memberId,
            @PathVariable int fiscalYear,
            @RequestBody DueDtos.PaymentInput input,
            @AuthenticationPrincipal CurrentUser actor) {
        try {
            return DueDtos.Recorded.of(payments.pay(memberId, fiscalYear, input.toInput(), actor.id()));
        } catch (DuesChangedException e) {
            throw e.with("line", DueDtos.Line.of(e.line()));
        }
    }

    @PostMapping("/payments/{id}/cancel")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancel(
            @PathVariable UUID id,
            @RequestBody(required = false) DueDtos.CancelInput input,
            @AuthenticationPrincipal CurrentUser actor) {
        payments.cancel(id, input == null ? null : input.reason(), actor.id());
    }

    private int year(Integer fiscalYear) {
        return fiscalYear == null ? service.currentYear() : fiscalYear;
    }
}
