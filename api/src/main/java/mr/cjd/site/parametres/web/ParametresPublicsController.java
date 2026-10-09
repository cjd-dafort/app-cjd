package mr.cjd.site.parametres.web;

import java.time.Duration;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.parametres.api.ParametresApi;
import mr.cjd.site.parametres.api.ParametresPublics;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Paramètres publics du site, sans session (contrat : contracts/parametres-api.yaml). */
@RestController
@RequestMapping("/api/public/parametres")
class ParametresPublicsController {

    /** 30 s côté API + au plus 30 s côté site : la modification est visible en moins de 60 s (R-04, SC-003). */
    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic();

    private final ParametresApi parametres;

    ParametresPublicsController(ParametresApi parametres) {
        this.parametres = parametres;
    }

    /** {@code lang} est obligatoire ; non déclaré {@code required} pour répondre par notre 400 en français. */
    @GetMapping
    ResponseEntity<ParametresPublics> lire(@RequestParam(required = false) String lang) {
        return ResponseEntity.ok().cacheControl(CACHE).body(parametres.publics(Langue.depuis(lang)));
    }
}
