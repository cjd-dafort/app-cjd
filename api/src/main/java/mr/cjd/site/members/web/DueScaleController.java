package mr.cjd.site.members.web;

import java.math.BigDecimal;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.members.domain.DueScaleService;
import mr.cjd.site.members.domain.MemberCategory;
import mr.cjd.site.members.web.dto.DueDtos;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Barème par catégorie (SPEC 022, US3) : lu par ADMIN et TREASURER, modifié et corrigé par ADMIN seul. */
@RestController
@RequestMapping("/api/admin/dues/scales/{fiscalYear}")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class DueScaleController {

    private final DueScaleService service;

    DueScaleController(DueScaleService service) {
        this.service = service;
    }

    @GetMapping
    DueDtos.Scale scale(@PathVariable int fiscalYear) {
        return DueDtos.Scale.of(service.scale(fiscalYear));
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    DueDtos.Scale update(
            @PathVariable int fiscalYear,
            @RequestBody DueDtos.ScaleInput input,
            @AuthenticationPrincipal CurrentUser actor) {
        return DueDtos.Scale.of(
                service.update(fiscalYear, input.graceDays(), input.amounts(), input.version(), actor.id()));
    }

    @GetMapping("/correction")
    @PreAuthorize("hasRole('ADMIN')")
    DueDtos.CorrectionPreview preview(
            @PathVariable int fiscalYear, @RequestParam MemberCategory category, @RequestParam BigDecimal amount) {
        return DueDtos.CorrectionPreview.of(service.previewCorrection(fiscalYear, category, amount));
    }

    @PostMapping("/correction")
    @PreAuthorize("hasRole('ADMIN')")
    DueDtos.Scale correct(
            @PathVariable int fiscalYear,
            @RequestBody DueDtos.CorrectionInput input,
            @AuthenticationPrincipal CurrentUser actor) {
        return DueDtos.Scale.of(service.correct(
                fiscalYear, input.category(), input.amount(), input.reason(), input.version(), actor.id()));
    }
}
