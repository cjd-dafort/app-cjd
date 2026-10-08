package mr.cjd.site.commun;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Route d'administration factice, réservée aux administrateurs : sert à tester le 401 et le 403 (R-08). */
@RestController
@RequestMapping("/api/admin/test-reserve")
class RouteAdminDeTest {

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    String lire() {
        return "ok";
    }
}
