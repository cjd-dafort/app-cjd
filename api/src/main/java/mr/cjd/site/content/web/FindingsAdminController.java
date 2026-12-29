package mr.cjd.site.content.web;

import jakarta.validation.Valid;
import java.util.ArrayList;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.domain.Findings;
import mr.cjd.site.content.domain.FindingsContent;
import mr.cjd.site.content.domain.FindingsService;
import mr.cjd.site.content.web.dto.FindingsAdmin;
import mr.cjd.site.content.web.dto.FindingsInput;
import mr.cjd.site.content.web.dto.FindingsPublicationResult;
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

/** Constat et résultats, pour les administrateurs et les éditeurs (contrat : contracts/findings-api.yaml). */
@RestController
@RequestMapping("/api/admin/findings")
@PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
class FindingsAdminController {

    private final FindingsService service;
    private final UserNames names;

    FindingsAdminController(FindingsService service, UserNames names) {
        this.service = service;
        this.names = names;
    }

    @GetMapping
    FindingsAdmin read() {
        return toDto(service.read());
    }

    @PutMapping
    FindingsAdmin save(@AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody FindingsInput input) {
        var content = new FindingsContent(input.title(), input.explanation(), input.keyFigures(), input.examResults());
        return toDto(service.save(input.version(), content, actor.id()));
    }

    @PostMapping("/publish")
    FindingsPublicationResult publish(
            @AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody PublicationRequest request) {
        var published = service.publish(request.version(), actor.id());
        var warnings = new ArrayList<PublicationResult.Warning>();
        for (var field : published.workingVersion().emptyArFields()) {
            warnings.add(new PublicationResult.Warning(field, "Version arabe incomplète : « " + label(field) + " »."));
        }
        return new FindingsPublicationResult(toDto(published), warnings);
    }

    /** Adresse d'aperçu (jeton de 10 minutes) ; jamais mise en cache. {@code lang} : « fr » (par défaut) ou « ar ». */
    @GetMapping("/preview")
    ResponseEntity<PreviewLink> preview(@RequestParam(required = false) String lang) {
        var link = service.linkPreview(lang == null ? Language.FR : Language.since(lang));
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new PreviewLink(link.url(), link.expiresAt()));
    }

    /** Libellé lisible d'un chemin de champ : « Titre », « Résultat 2 », « Chiffre de départ 1 ». */
    static String label(String field) {
        if (field.equals("title")) {
            return "Titre";
        }
        if (field.equals("explanation")) {
            return "Texte d'explication";
        }
        var index = Integer.parseInt(field.replaceAll("\\D", "")) + 1;
        return (field.startsWith("keyFigures") ? "Chiffre de départ " : "Résultat ") + index;
    }

    private FindingsAdmin toDto(Findings findings) {
        var authors = new ArrayList<UUID>();
        if (findings.getUpdatedBy() != null) {
            authors.add(findings.getUpdatedBy());
        }
        if (findings.getPublishedBy() != null) {
            authors.add(findings.getPublishedBy());
        }
        var namesById = names.names(authors);
        var working = findings.workingVersion();
        return new FindingsAdmin(
                findings.getVersion(),
                findings.getStatus(),
                working,
                findings.getUpdatedBy() == null ? null : namesById.get(findings.getUpdatedBy()),
                findings.getUpdatedAt(),
                findings.getPublishedBy() == null ? null : namesById.get(findings.getPublishedBy()),
                findings.getPublishedAt(),
                working.emptyArFields(),
                working.toConfirmCount());
    }
}
