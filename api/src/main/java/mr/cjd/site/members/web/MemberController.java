package mr.cjd.site.members.web;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.members.domain.DueService;
import mr.cjd.site.members.domain.MemberService;
import mr.cjd.site.members.domain.MemberStatus;
import mr.cjd.site.members.web.dto.MemberDetail;
import mr.cjd.site.members.web.dto.MemberInput;
import mr.cjd.site.members.web.dto.MemberSummary;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Registre des membres (US1, US5, FR-007) : ADMIN et TREASURER ; anonymisation ADMIN. */
@RestController
@RequestMapping("/api/admin/members")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class MemberController {

    private final MemberService members;
    private final DueService dues;

    MemberController(MemberService members, DueService dues) {
        this.members = members;
        this.dues = dues;
    }

    @GetMapping
    List<MemberSummary> list(@RequestParam(required = false) MemberStatus status) {
        var statuses = dues.currentStatuses();
        return members.list(status).stream()
                .map(m -> MemberSummary.of(m, statuses.get(m.getId())))
                .toList();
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

    private MemberDetail detail(UUID id) {
        return MemberDetail.of(members.find(id), dues.history(id));
    }
}
