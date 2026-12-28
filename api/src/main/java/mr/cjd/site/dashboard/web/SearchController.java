package mr.cjd.site.dashboard.web;

import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.dashboard.domain.SearchService;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Recherche globale du tableau de bord (SPEC 030) : ce que le rôle peut voir, et rien d'autre. */
@RestController
@RequestMapping("/api/admin/search")
class SearchController {

    private final SearchService search;

    SearchController(SearchService search) {
        this.search = search;
    }

    @GetMapping
    SearchService.Results search(
            @RequestParam(required = false) String q,
            Authentication authentication,
            @AuthenticationPrincipal CurrentUser user) {
        return search.search(Viewers.of(authentication, user), q);
    }
}
