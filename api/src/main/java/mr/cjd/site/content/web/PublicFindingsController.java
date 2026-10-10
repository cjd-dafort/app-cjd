package mr.cjd.site.content.web;

import java.time.Duration;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.FindingsApi;
import mr.cjd.site.content.api.FindingsDisplay;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Constat public du site, sans session (contrat : contracts/findings-api.yaml). */
@RestController
@RequestMapping("/api/public/findings")
class PublicFindingsController {

    /** 30 s côté API + au plus 30 s côté site : la publication est visible en moins de 60 s (FR-013). */
    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic();

    private final FindingsApi findings;

    PublicFindingsController(FindingsApi findings) {
        this.findings = findings;
    }

    /** {@code lang} est obligatoire ; non déclaré {@code required} pour répondre par notre 400 en français. */
    @GetMapping
    ResponseEntity<FindingsDisplay> read(
            @RequestParam(required = false) String lang, @RequestParam(required = false) String preview) {
        var display = findings.display(Language.since(lang), preview);
        // Un aperçu valide n'est jamais mis en cache, ni par l'API ni par un intermédiaire.
        return ResponseEntity.ok()
                .cacheControl(display.preview() ? CacheControl.noStore() : CACHE)
                .body(display);
    }
}
