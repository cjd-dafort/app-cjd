package mr.cjd.site.content.domain;

import java.time.Clock;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.PublishableContent;
import mr.cjd.site.content.api.ContentTodoApi;
import mr.cjd.site.content.infra.AboutRepository;
import mr.cjd.site.content.infra.ActionRepository;
import mr.cjd.site.content.infra.FindingsRepository;
import mr.cjd.site.content.infra.HeroRepository;
import mr.cjd.site.content.infra.NewsRepository;
import mr.cjd.site.media.api.MediaApi;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Éléments « À faire » des contenus éditoriaux (SPEC 011, research R-03). */
@Service
class ContentTodoService implements ContentTodoApi {

    static final String HERO_TITLE = "Page d’accueil";
    static final String FINDINGS_TITLE = "Constat et résultats";
    static final String ABOUT_TITLE = "Qui sommes-nous";
    private static final String UNTITLED = "Sans titre";

    private final ActionRepository actions;
    private final NewsRepository news;
    private final AboutRepository about;
    private final HeroRepository hero;
    private final FindingsRepository findings;
    private final MediaApi media;
    private final Clock clock;

    ContentTodoService(
            ActionRepository actions,
            NewsRepository news,
            AboutRepository about,
            HeroRepository hero,
            FindingsRepository findings,
            MediaApi media,
            Clock clock) {
        this.actions = actions;
        this.news = news;
        this.about = about;
        this.hero = hero;
        this.findings = findings;
        this.media = media;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PendingContent> missingArabic() {
        var result = new ArrayList<PendingContent>();
        for (var action : actions.findOnline()) {
            if (!action.contentPublished().emptyArFields().isEmpty()) {
                result.add(new PendingContent(
                        Kind.ACTION,
                        action.getId(),
                        title(action.contentPublished().title())));
            }
        }
        for (var item : news.findOnline()) {
            if (!item.contentPublished().arabicComplete()) {
                result.add(new PendingContent(
                        Kind.NEWS, item.getId(), title(item.contentPublished().title())));
            }
        }
        about.findById(About.ID)
                .filter(a -> a.getUpdatedAt() != null && a.missingArabicFields() > 0)
                .ifPresent(a -> result.add(new PendingContent(Kind.ABOUT, null, ABOUT_TITLE)));
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PendingContent> drafts() {
        var result = new ArrayList<PendingContent>();
        actions.findAll().stream()
                .filter(a -> unpublished(a))
                .sorted(recentFirst())
                .forEach(a -> result.add(new PendingContent(
                        Kind.ACTION, a.getId(), title(a.workingVersion().title()))));
        news.findAllRecentFirst().stream()
                .filter(n -> unpublished(n))
                .forEach(n -> result.add(new PendingContent(
                        Kind.NEWS, n.getId(), title(n.workingVersion().title()))));
        if (unpublished(hero.readUnique())) {
            result.add(new PendingContent(Kind.HERO, null, HERO_TITLE));
        }
        if (unpublished(findings.readUnique())) {
            result.add(new PendingContent(Kind.FINDINGS, null, FINDINGS_TITLE));
        }
        return result;
    }

    @Override
    public String currentSchoolYear() {
        return SchoolYear.current(clock).label();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ActionSummary> currentYearActions(int limit) {
        int year = SchoolYear.current(clock).start();
        return actions.findAll().stream()
                .filter(a -> a.groupYear() == year)
                .sorted(recentFirst())
                .limit(limit)
                .map(a -> {
                    var content = a.workingVersion();
                    return new ActionSummary(
                            a.getId(),
                            title(content.title()),
                            content.place() == null ? null : content.place().fr(),
                            content.date(),
                            a.getStatus(),
                            content.emptyArFields().isEmpty(),
                            a.getUpdatedAt(),
                            content.photoId() == null ? null : media.image(content.photoId(), Language.FR));
                })
                .toList();
    }

    /**
     * Jamais publié ou modifié sans publication. Une actualité programmée attend sa date : ce n'est pas un oubli. Un
     * contenu unique jamais touché (accroche ou constat vides à l'installation) n'est pas un brouillon.
     */
    private static boolean unpublished(PublishableContent content) {
        return switch (content.getStatus()) {
            case PUBLISHED_MODIFIED -> true;
            case DRAFT -> content.getUpdatedAt() != null;
            case PUBLISHED, SCHEDULED -> false;
        };
    }

    private static Comparator<PublishableContent> recentFirst() {
        return Comparator.comparing(PublishableContent::getUpdatedAt, Comparator.nullsLast(Comparator.reverseOrder()));
    }

    private static String title(BilingualText text) {
        return text == null || text.fr() == null || text.fr().isBlank()
                ? UNTITLED
                : text.fr().strip();
    }
}
