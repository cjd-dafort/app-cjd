package mr.cjd.site.content.web;

import jakarta.validation.Valid;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.domain.Hero;
import mr.cjd.site.content.domain.HeroContent;
import mr.cjd.site.content.domain.HeroService;
import mr.cjd.site.content.web.dto.HeroAdmin;
import mr.cjd.site.content.web.dto.HeroInput;
import mr.cjd.site.content.web.dto.PreviewLink;
import mr.cjd.site.content.web.dto.PublicationRequest;
import mr.cjd.site.content.web.dto.PublicationResult;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Accroche de la page d'accueil, pour les administrateurs et les éditeurs (contrat : contracts/accroche-api.yaml). */
@RestController
@RequestMapping("/api/admin/hero")
@PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
class HeroAdminController {

    private final HeroService service;
    private final UserNames names;

    HeroAdminController(HeroService service, UserNames names) {
        this.service = service;
        this.names = names;
    }

    @GetMapping
    HeroAdmin read() {
        return toDto(service.read());
    }

    @PutMapping
    HeroAdmin save(@AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody HeroInput input) {
        var content = new HeroContent(
                input.title(),
                input.highlightedWord(),
                input.intro(),
                input.button1(),
                input.button2(),
                input.photoId());
        return toDto(service.save(input.version(), content, actor.id()));
    }

    @PostMapping("/publish")
    PublicationResult publish(
            @AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody PublicationRequest request) {
        var published = service.publish(request.version(), actor.id());
        var warnings = new ArrayList<PublicationResult.Warning>();
        for (var field : published.workingVersion().emptyArFields()) {
            warnings.add(new PublicationResult.Warning(
                    field.apiName(), "Version arabe incomplète : « " + field.label() + " » n'a pas de version arabe."));
        }
        return new PublicationResult(toDto(published), warnings);
    }

    /** Adresse d'aperçu (jeton de 10 minutes) ; jamais mise en cache. {@code lang} : « fr » ou « ar ». */
    @GetMapping("/preview")
    ResponseEntity<PreviewLink> preview(@RequestParam(required = false) String lang) {
        var link = service.linkPreview(Language.since(lang));
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new PreviewLink(link.url(), link.expiresAt()));
    }

    private HeroAdmin toDto(Hero hero) {
        var authors = new ArrayList<UUID>();
        if (hero.getUpdatedBy() != null) {
            authors.add(hero.getUpdatedBy());
        }
        if (hero.getPublishedBy() != null) {
            authors.add(hero.getPublishedBy());
        }
        var namesById = names.names(authors);
        var working = hero.workingVersion();
        List<String> emptyArFields =
                working.emptyArFields().stream().map(c -> c.apiName()).toList();
        var completeness = working.arCompleteness();
        return new HeroAdmin(
                hero.getVersion(),
                hero.getStatus(),
                new HeroAdmin.Working(
                        working.title(),
                        working.highlightedWord(),
                        working.intro(),
                        working.button1(),
                        working.button2(),
                        working.photoId()),
                hero.contentPublished().photoId(),
                hero.getUpdatedBy() == null ? null : namesById.get(hero.getUpdatedBy()),
                hero.getUpdatedAt(),
                hero.getPublishedBy() == null ? null : namesById.get(hero.getPublishedBy()),
                hero.getPublishedAt(),
                emptyArFields,
                new HeroAdmin.Completeness(completeness.filled(), completeness.total()));
    }
}
