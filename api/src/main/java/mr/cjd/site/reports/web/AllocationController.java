package mr.cjd.site.reports.web;

import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.reports.domain.AllocationService;
import mr.cjd.site.reports.web.dto.AllocationDto;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Rattachement des opérations (US2, FR-005) : ADMIN et TREASURER. */
@RestController
@RequestMapping("/api/admin/allocations")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class AllocationController {

    private final AllocationService service;
    private final UserNames names;

    AllocationController(AllocationService service, UserNames names) {
        this.service = service;
        this.names = names;
    }

    @GetMapping("/options")
    AllocationService.Options options() {
        return service.options();
    }

    @GetMapping("/{transactionId}")
    AllocationDto get(@PathVariable UUID transactionId) {
        return dto(service.view(transactionId));
    }

    @PutMapping("/{transactionId}")
    AllocationDto put(
            @PathVariable UUID transactionId,
            @RequestBody AllocationDto.Input input,
            @AuthenticationPrincipal CurrentUser actor) {
        return dto(service.allocate(transactionId, input.grantId(), input.actionId(), input.version(), actor.id()));
    }

    private AllocationDto dto(AllocationService.View view) {
        var authors =
                view.history().stream().map(h -> h.getChangedBy()).distinct().toList();
        return AllocationDto.of(view, names.names(authors));
    }
}
