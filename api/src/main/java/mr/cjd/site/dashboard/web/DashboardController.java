package mr.cjd.site.dashboard.web;

import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.dashboard.domain.DashboardService;
import mr.cjd.site.dashboard.domain.DashboardService.Dashboard;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Tableau de bord du backoffice (SPEC 011) : une seule requête pour tout l'écran (FR-005), contenu selon le rôle. */
@RestController
@RequestMapping("/api/admin/dashboard")
class DashboardController {

    private final DashboardService dashboard;

    DashboardController(DashboardService dashboard) {
        this.dashboard = dashboard;
    }

    @GetMapping
    Dashboard read(Authentication authentication, @AuthenticationPrincipal CurrentUser user) {
        return dashboard.read(Viewers.of(authentication, user));
    }
}
