package mr.cjd.site.dashboard.web;

import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.dashboard.domain.Viewer;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;

/** Rôle de la session : l'autorité Spring Security, jamais un paramètre de la requête. */
final class Viewers {

    private Viewers() {}

    static Viewer of(Authentication authentication, CurrentUser user) {
        for (var role : new Viewer.Role[] {Viewer.Role.ADMIN, Viewer.Role.EDITOR, Viewer.Role.TREASURER}) {
            boolean has = authentication.getAuthorities().stream()
                    .anyMatch(a -> a.getAuthority().equals("ROLE_" + role.name()));
            if (has) {
                return new Viewer(user.id(), role);
            }
        }
        throw new AccessDeniedException("Rôle inconnu");
    }
}
