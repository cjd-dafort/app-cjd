package mr.cjd.site.contenus.web;

import java.time.Duration;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.contenus.api.AccrocheApi;
import mr.cjd.site.contenus.api.AffichageAccroche;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Accroche publique du site, sans session (contrat : contracts/accroche-api.yaml). */
@RestController
@RequestMapping("/api/public/accroche")
class AccrochePubliqueController {

    /** 30 s côté API + au plus 30 s côté site : la publication est visible en moins de 60 s (R-09, SC-002). */
    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic();

    private final AccrocheApi accroche;

    AccrochePubliqueController(AccrocheApi accroche) {
        this.accroche = accroche;
    }

    /** {@code lang} est obligatoire ; non déclaré {@code required} pour répondre par notre 400 en français. */
    @GetMapping
    ResponseEntity<AffichageAccroche> lire(
            @RequestParam(required = false) String lang, @RequestParam(required = false) String apercu) {
        var affichage = accroche.affichage(Langue.depuis(lang), apercu);
        // Un aperçu valide n'est jamais mis en cache, ni par l'API ni par un intermédiaire.
        var cacheControl = affichage.apercu() ? CacheControl.noStore() : CACHE;
        return ResponseEntity.ok().cacheControl(cacheControl).body(affichage);
    }
}
