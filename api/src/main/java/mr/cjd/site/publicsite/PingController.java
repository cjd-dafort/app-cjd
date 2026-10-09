package mr.cjd.site.publicsite;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Point de contrôle du squelette ; remplacé par l'API publique agrégée (SPEC 008). */
@RestController
class PingController {

    @GetMapping("/api/public/ping")
    Map<String, String> ping() {
        return Map.of("status", "ok");
    }
}
