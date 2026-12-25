package mr.cjd.site.members.web;

import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.common.Language;
import mr.cjd.site.members.domain.DueReminderService;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Relance WhatsApp (SPEC 014.3) : ADMIN et TREASURER ; message à relire, puis trace de l'ouverture. */
@RestController
@RequestMapping("/api/admin/dues/{memberId}/{fiscalYear}")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class DueReminderController {

    private final DueReminderService reminders;

    DueReminderController(DueReminderService reminders) {
        this.reminders = reminders;
    }

    record Input(Language language) {}

    @GetMapping("/reminder")
    ResponseEntity<DueReminderService.Draft> draft(
            @PathVariable UUID memberId, @PathVariable int fiscalYear, @AuthenticationPrincipal CurrentUser actor) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(reminders.draft(memberId, fiscalYear, actor.id()));
    }

    @PostMapping("/reminders")
    @ResponseStatus(HttpStatus.CREATED)
    DueReminderService.Recorded record(
            @PathVariable UUID memberId,
            @PathVariable int fiscalYear,
            @RequestBody Input input,
            @AuthenticationPrincipal CurrentUser actor) {
        return reminders.record(memberId, fiscalYear, input.language(), actor.id());
    }
}
