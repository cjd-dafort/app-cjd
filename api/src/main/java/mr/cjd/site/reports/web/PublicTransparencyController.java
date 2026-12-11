package mr.cjd.site.reports.web;

import java.time.Duration;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.reports.domain.TransparencyService;
import mr.cjd.site.reports.web.dto.TransparencyDtos;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Synthèse de transparence du site (US6, FR-011, FR-016) : sans session, cache public de 60 s, aperçu jamais en cache. */
@RestController
@RequestMapping("/api/public/transparency")
class PublicTransparencyController {

    private static final CacheControl PUBLIC =
            CacheControl.maxAge(Duration.ofSeconds(60)).cachePublic();

    private final TransparencyService service;

    PublicTransparencyController(TransparencyService service) {
        this.service = service;
    }

    @GetMapping
    ResponseEntity<TransparencyDtos.PublicTransparency> get(
            @RequestParam(required = false) String lang, @RequestParam(required = false) String preview) {
        if (!"fr".equals(lang) && !"ar".equals(lang)) {
            throw new ApiError(HttpStatus.BAD_REQUEST, "Langue inconnue", "Langue attendue : fr ou ar");
        }
        var view = service.publicView(lang, preview)
                .orElseThrow(() -> new ApiError(
                        HttpStatus.NOT_FOUND, "Aucune synthèse publiée", "Aucune synthèse publiée dans cette langue"));
        return ResponseEntity.ok()
                .cacheControl(view.preview() ? CacheControl.noStore() : PUBLIC)
                .body(TransparencyDtos.PublicTransparency.of(view.snapshot(), lang, view.preview()));
    }
}
