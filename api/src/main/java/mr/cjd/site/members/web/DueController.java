package mr.cjd.site.members.web;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.members.domain.DueService;
import mr.cjd.site.members.domain.DueStatus;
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

/** Cotisations (US2 à US4) : ADMIN et TREASURER ; barème et annulation d'un paiement ADMIN. */
@RestController
@RequestMapping("/api/admin/dues")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class DueController {

    private final DueService service;

    DueController(DueService service) {
        this.service = service;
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
            @AuthenticationPrincipal CurrentUser actor) {
        int year = year(fiscalYear);
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("cotisations-" + new FiscalYear(year).label() + ".csv")
                                .build()
                                .toString())
                .body(service.export(year, status, category, actor.id()));
    }

    @GetMapping("/scales/{fiscalYear}")
    DueDtos.Scale scale(@PathVariable int fiscalYear) {
        return scale(service.scale(fiscalYear));
    }

    @PutMapping("/scales/{fiscalYear}")
    @PreAuthorize("hasRole('ADMIN')")
    DueDtos.Scale setScale(
            @PathVariable int fiscalYear,
            @RequestBody DueDtos.ScaleInput input,
            @AuthenticationPrincipal CurrentUser actor) {
        return scale(service.setScale(fiscalYear, input.amount(), input.graceDays(), input.version(), actor.id()));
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

    @PostMapping("/{memberId}/{fiscalYear}/payments")
    @ResponseStatus(HttpStatus.CREATED)
    List<DueDtos.Recorded> pay(
            @PathVariable UUID memberId,
            @PathVariable int fiscalYear,
            @RequestBody DueDtos.PaymentInput input,
            @AuthenticationPrincipal CurrentUser actor) {
        return service.pay(memberId, fiscalYear, input.toInput(), actor.id()).stream()
                .map(p -> new DueDtos.Recorded(p.getId(), fiscalYear, p.getAmount(), p.getCashTransactionId()))
                .toList();
    }

    @PostMapping("/payments/{id}/cancel")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancel(
            @PathVariable UUID id,
            @RequestBody(required = false) DueDtos.CancelInput input,
            @AuthenticationPrincipal CurrentUser actor) {
        service.cancelPayment(id, input == null ? null : input.reason(), actor.id());
    }

    private int year(Integer fiscalYear) {
        return fiscalYear == null ? service.currentYear() : fiscalYear;
    }

    private static DueDtos.Scale scale(mr.cjd.site.members.domain.DueScale s) {
        return new DueDtos.Scale(
                s.getFiscalYear(),
                new FiscalYear(s.getFiscalYear()).label(),
                s.getAmount(),
                s.getGraceDays(),
                s.getVersion());
    }
}
