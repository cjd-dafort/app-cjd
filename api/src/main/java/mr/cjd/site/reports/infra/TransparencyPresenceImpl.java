package mr.cjd.site.reports.infra;

import java.util.List;
import mr.cjd.site.publicsite.TransparencyPresence;
import mr.cjd.site.reports.domain.TransparencyService;
import org.springframework.stereotype.Component;

/** Pages « Transparence » du plan du site (SPEC 008 FR-013, SC-004) : une par langue publiée de la synthèse en ligne. */
@Component
class TransparencyPresenceImpl implements TransparencyPresence {

    private final TransparencyService service;

    TransparencyPresenceImpl(TransparencyService service) {
        this.service = service;
    }

    @Override
    public List<String> pages() {
        return service.publishedLanguages().stream()
                .map(l -> "/" + l + "/transparence")
                .toList();
    }
}
