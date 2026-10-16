package mr.cjd.site.settings.web;

import java.time.Duration;
import mr.cjd.site.common.Language;
import mr.cjd.site.settings.api.PublicSettings;
import mr.cjd.site.settings.api.SettingsApi;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Paramètres publics du site, sans session (contrat : contracts/parametres-api.yaml). */
@RestController
@RequestMapping("/api/public/settings")
class PublicSettingsController {

    /** 30 s côté API + au plus 30 s côté site : la modification est visible en moins de 60 s (R-04, SC-003). */
    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic();

    private final SettingsApi settings;

    PublicSettingsController(SettingsApi settings) {
        this.settings = settings;
    }

    /** {@code lang} est obligatoire ; non déclaré {@code required} pour répondre par notre 400 en français. */
    @GetMapping
    ResponseEntity<PublicSettings> read(@RequestParam(required = false) String lang) {
        return ResponseEntity.ok().cacheControl(CACHE).body(settings.publicItem(Language.since(lang)));
    }
}
