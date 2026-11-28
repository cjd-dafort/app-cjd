package mr.cjd.site.content.web;

import java.time.Duration;
import java.util.List;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.NewsApi;
import mr.cjd.site.content.api.NewsDisplay;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Actualités publiques du site, sans session (contrat : contracts/news-api.yaml). */
@RestController
@RequestMapping("/api/public/news")
class PublicNewsController {

    /** 30 s côté API + au plus 30 s côté site : un changement est visible en moins de 60 s. */
    private static final CacheControl CACHE =
            CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic();

    private static final int LIMIT_MAX = 50;

    private final NewsApi news;

    PublicNewsController(NewsApi news) {
        this.news = news;
    }

    @GetMapping
    ResponseEntity<List<NewsDisplay.Card>> latest(
            @RequestParam(required = false) String lang, @RequestParam(required = false) Integer limit) {
        int effective = limit == null ? 3 : Math.max(1, Math.min(LIMIT_MAX, limit));
        return ResponseEntity.ok().cacheControl(CACHE).body(news.latest(Language.since(lang), effective));
    }

    @GetMapping("/{slug}")
    ResponseEntity<NewsDisplay.Page> page(@PathVariable String slug, @RequestParam(required = false) String lang) {
        return news.page(slug, Language.since(lang))
                .map(page -> ResponseEntity.ok().cacheControl(CACHE).body(page))
                .orElseThrow(() -> new ApiError(
                        HttpStatus.NOT_FOUND,
                        "Actualité introuvable",
                        "Cette actualité n'existe pas ou n'est plus en ligne."));
    }
}
