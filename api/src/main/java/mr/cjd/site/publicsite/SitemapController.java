package mr.cjd.site.publicsite;

import java.time.Duration;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** {@code sitemap.xml} et {@code robots.txt}, sans session ; le proxy les sert depuis {@code /sitemap.xml} et {@code /robots.txt} (R-12). */
@RestController
class SitemapController {

    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic();

    private final SitemapService service;

    SitemapController(SitemapService service) {
        this.service = service;
    }

    @GetMapping(value = "/api/public/sitemap.xml", produces = MediaType.APPLICATION_XML_VALUE)
    ResponseEntity<String> sitemap() {
        return ResponseEntity.ok().cacheControl(CACHE).body(service.sitemap());
    }

    @GetMapping(value = "/api/public/robots.txt", produces = MediaType.TEXT_PLAIN_VALUE)
    ResponseEntity<String> robots() {
        return ResponseEntity.ok().cacheControl(CACHE).body(service.robots());
    }
}
