package mr.cjd.site.content.web;

import java.time.Duration;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.HeroApi;
import mr.cjd.site.content.api.HeroDisplay;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Accroche publique du site, sans session (contrat : contracts/accroche-api.yaml). */
@RestController
@RequestMapping("/api/public/hero")
class PublicHeroController {

    /** 30 s côté API + au plus 30 s côté site : la publication est visible en moins de 60 s (R-09, SC-002). */
    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic();

    private final HeroApi hero;

    PublicHeroController(HeroApi hero) {
        this.hero = hero;
    }

    /** {@code lang} est obligatoire ; non déclaré {@code required} pour répondre par notre 400 en français. */
    @GetMapping
    ResponseEntity<HeroDisplay> read(
            @RequestParam(required = false) String lang, @RequestParam(required = false) String preview) {
        var display = hero.display(Language.since(lang), preview);
        // Un aperçu valide n'est jamais mis en cache, ni par l'API ni par un intermédiaire.
        var cacheControl = display.preview() ? CacheControl.noStore() : CACHE;
        return ResponseEntity.ok().cacheControl(cacheControl).body(display);
    }
}
