package mr.cjd.site.content.web;

import java.time.Duration;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.ActionsApi;
import mr.cjd.site.content.api.ActionsDisplay;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Actions publiques du site, sans session (contrat : contracts/actions-api.yaml). */
@RestController
@RequestMapping("/api/public/actions")
class PublicActionsController {

    /** 30 s côté API + au plus 30 s côté site : un changement est visible en moins de 60 s (R-08). */
    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic();

    private final ActionsApi actions;

    PublicActionsController(ActionsApi actions) {
        this.actions = actions;
    }

    @GetMapping
    ResponseEntity<ActionsDisplay> read(
            @RequestParam(required = false) String lang, @RequestParam(required = false) String preview) {
        var display = actions.display(Language.since(lang), preview);
        return ResponseEntity.ok()
                .cacheControl(display.preview() ? CacheControl.noStore() : CACHE)
                .body(display);
    }
}
