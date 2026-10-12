package mr.cjd.site.content.web;

import java.time.Duration;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.AboutApi;
import mr.cjd.site.content.api.AboutDisplay;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** « Qui sommes-nous » du site, sans session (contrat : contracts/about-api.yaml). */
@RestController
@RequestMapping("/api/public/about")
class PublicAboutController {

    /** 30 s côté API + au plus 30 s côté site : un changement est visible en moins de 60 s (FR-006). */
    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic();

    private final AboutApi about;

    PublicAboutController(AboutApi about) {
        this.about = about;
    }

    /** {@code lang} est obligatoire ; non déclaré {@code required} pour répondre par notre 400 en français. */
    @GetMapping
    ResponseEntity<AboutDisplay> read(@RequestParam(required = false) String lang) {
        return ResponseEntity.ok().cacheControl(CACHE).body(about.display(Language.since(lang)));
    }
}
