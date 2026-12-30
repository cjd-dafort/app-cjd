package mr.cjd.site.content.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.content.api.NewsApi;
import mr.cjd.site.content.api.NewsDisplay;
import mr.cjd.site.content.infra.NewsCache;
import mr.cjd.site.content.infra.NewsRepository;
import mr.cjd.site.media.api.MediaApi;
import mr.cjd.site.media.api.PublicImage;
import mr.cjd.site.media.api.ShareImage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Actualités (SPEC 010) : cycle Enregistrer / Publier / Programmer / Dépublier, version de travail des actualités
 * publiées (constitution VI), journal de chaque opération, et affichage public.
 */
@Service
public class NewsService implements NewsApi {

    static final String TYPE = "NEWS";
    static final String COVER_FIELD = "coverId";
    static final String COVER_SLOT = "NEWS";
    static final String MESSAGE_CONFLICT = "Une autre personne a modifié cette actualité. Rechargez-la.";
    static final String PUBLIC_PATH = "/actualites/";

    /** Aperçu de partage : ce que WhatsApp et Facebook montreront (FR-005, US3). */
    public record SharePreview(String url, String title, String description, ShareImage image) {}

    private final NewsRepository news;
    private final NewsCache cache;
    private final MediaApi mediaApi;
    private final UserNames names;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final String siteUrl;

    NewsService(
            NewsRepository news,
            NewsCache cache,
            MediaApi mediaApi,
            UserNames names,
            ApplicationEventPublisher events,
            Clock clock,
            @Value("${cjd.site-url}") String siteUrl) {
        this.news = news;
        this.cache = cache;
        this.mediaApi = mediaApi;
        this.names = names;
        this.events = events;
        this.clock = clock;
        this.siteUrl = siteUrl.replaceAll("/+$", "");
    }

    // ------------------------------------------------------------------ backoffice

    @Transactional(readOnly = true)
    public List<NewsItem> list() {
        return news.findAllRecentFirst();
    }

    @Transactional(readOnly = true)
    public NewsItem read(UUID id) {
        return news.findById(id).orElseThrow(NewsService::notFound);
    }

    /** Vignette de la couverture, ou {@code null}. */
    @Transactional(readOnly = true)
    public PublicImage thumbnail(UUID coverId) {
        return cover(coverId, Language.FR);
    }

    /** Crée une actualité brouillon ; le site ne change pas. */
    @Transactional
    public NewsItem create(NewsContent raw, UUID actor) {
        var content = validForSave(raw);
        var slug = Slugs.unique(Slugs.of(content.title().fr()), news::existsBySlug);
        var created = persist(NewsItem.create(content, slug, actor, now()));
        trace(actor, "news.created", created, "créée", null, List.of());
        return created;
    }

    /**
     * Enregistre la version de travail ; le site ne change pas (constitution VI). Une actualité programmée doit rester
     * publiable. Le slug suit le titre français tant que l'actualité n'a jamais été publiée.
     */
    @Transactional
    public NewsItem save(UUID id, int version, NewsContent raw, UUID actor) {
        var item = readForUpdate(id, version);
        var content = validForSave(raw);
        if (item.getStatus() == PublicationStatus.SCHEDULED) {
            require(publicationErrors(content));
        }
        var before = item.workingVersion();
        if (item.saveDraft(content, actor, now())) {
            if (!item.slugLocked()) {
                var base = Slugs.of(content.title().fr());
                if (!item.getSlug().equals(base)
                        && !item.getSlug().matches(java.util.regex.Pattern.quote(base) + "-\\d+")) {
                    item.renameSlug(Slugs.unique(base, s -> news.existsBySlugAndIdNot(s, id)));
                }
            }
            item = persist(item);
            trace(
                    actor,
                    "news.saved",
                    item,
                    "version de travail enregistrée",
                    null,
                    ActivityChange.collect()
                            .masked("photo", before.coverId(), content.coverId())
                            .value(
                                    "date affichée",
                                    ActivityChange.day(before.displayDate()),
                                    ActivityChange.day(content.displayDate()))
                            .text("titre", before.title(), content.title())
                            .maskedText("résumé", before.summary(), content.summary())
                            .maskedText("texte", before.body(), content.body())
                            .list());
        }
        return item;
    }

    /** Met la version de travail en ligne : publication immédiate ou publication des modifications. */
    @Transactional
    public NewsItem publish(UUID id, int version, UUID actor) {
        var item = readForUpdate(id, version);
        if (!item.hasDraft()) {
            throw new ApiError(HttpStatus.CONFLICT, "Rien à publier", "Aucune modification à publier.");
        }
        require(publicationErrors(item.workingVersion()));
        boolean wasOnline = item.isOnline();
        item.publish(actor, now());
        var published = persist(item);
        events.publishEvent(new NewsChanged());
        trace(actor, "news.published", published, wasOnline ? "modifications publiées" : "publiée", null, List.of());
        return published;
    }

    /**
     * Programme la publication (US2). L'heure, ramenée à la minute, doit être postérieure à la minute courante
     * (research.md R8) ; le contenu doit être publiable.
     */
    @Transactional
    public NewsItem schedule(UUID id, int version, Instant at, UUID actor) {
        var item = readForUpdate(id, version);
        if (item.isOnline()) {
            throw new ApiError(HttpStatus.CONFLICT, "Déjà en ligne", "Cette actualité est déjà publiée.");
        }
        var errors = new ArrayList<>(publicationErrors(item.workingVersion()));
        var minute = at == null ? null : at.truncatedTo(ChronoUnit.MINUTES);
        if (minute == null) {
            errors.add(new FieldError("scheduledFor", "La date et l'heure de publication sont obligatoires"));
        } else if (!minute.isAfter(clock.instant().truncatedTo(ChronoUnit.MINUTES))) {
            errors.add(new FieldError("scheduledFor", "La date de publication doit être dans le futur"));
        }
        require(errors);
        item.schedule(minute, actor, now());
        var saved = persist(item);
        trace(
                actor,
                "news.scheduled",
                saved,
                "programmée pour le " + minute,
                "publication le " + ActivityChange.moment(minute),
                List.of());
        return saved;
    }

    @Transactional
    public NewsItem unschedule(UUID id, int version, UUID actor) {
        var item = readForUpdate(id, version);
        if (item.getStatus() != PublicationStatus.SCHEDULED) {
            throw new ApiError(HttpStatus.CONFLICT, "Pas programmée", "Cette actualité n'est pas programmée.");
        }
        item.unschedule(actor, now());
        var saved = persist(item);
        trace(actor, "news.unscheduled", saved, "programmation annulée", null, List.of());
        return saved;
    }

    /** Abandonne les modifications non publiées ; le site ne change pas. */
    @Transactional
    public NewsItem discardDraft(UUID id, int version, UUID actor) {
        var item = readForUpdate(id, version);
        if (item.getStatus() != PublicationStatus.PUBLISHED_MODIFIED) {
            throw new ApiError(HttpStatus.CONFLICT, "Rien à abandonner", "Aucune modification en attente.");
        }
        item.discardDraft(actor, now());
        var saved = persist(item);
        trace(actor, "news.draft-discarded", saved, "modifications abandonnées", null, List.of());
        return saved;
    }

    /** Retire l'actualité du site ; elle redevient un brouillon et sa page renvoie 404. */
    @Transactional
    public NewsItem unpublish(UUID id, int version, UUID actor) {
        var item = readForUpdate(id, version);
        if (!item.isOnline()) {
            throw new ApiError(HttpStatus.CONFLICT, "Déjà hors ligne", "Cette actualité n'est pas publiée.");
        }
        item.unpublish(actor, now());
        var saved = persist(item);
        events.publishEvent(new NewsChanged());
        trace(actor, "news.unpublished", saved, "dépubliée", null, List.of());
        return saved;
    }

    /** Supprime définitivement un brouillon ; une actualité publiée ou programmée doit d'abord être retirée. */
    @Transactional
    public void delete(UUID id, UUID actor) {
        var item = read(id);
        if (item.getStatus() != PublicationStatus.DRAFT) {
            throw new ApiError(
                    HttpStatus.CONFLICT,
                    "Suppression impossible",
                    "Seul un brouillon peut être supprimé. Dépubliez ou déprogrammez d'abord l'actualité.");
        }
        var title = titleOf(item);
        news.delete(item);
        news.flush();
        events.publishEvent(new ActivityPerformed(
                        actor, "news.deleted", TYPE, id.toString(), "Actualité « " + title + " » : supprimée", now())
                .withDetail(title));
    }

    /**
     * Publie les actualités programmées dont l'heure est arrivée (FR-003). Chaque publication est attribuée, dans le
     * journal, à la personne qui l'a programmée.
     *
     * @return le nombre d'actualités publiées
     */
    @Transactional
    public int publishDue(Instant now) {
        int count = 0;
        for (var item : news.findDue(now)) {
            var actor = item.getScheduledBy();
            var at = item.getScheduledFor();
            item.publish(actor, at);
            persist(item);
            events.publishEvent(new ActivityPerformed(
                            actor,
                            "news.published",
                            TYPE,
                            item.getId().toString(),
                            "Actualité « " + titleOf(item) + " » : publiée (programmation)",
                            now.truncatedTo(ChronoUnit.MICROS))
                    .withDetail(titleOf(item) + " · publication programmée"));
            count++;
        }
        if (count > 0) {
            events.publishEvent(new NewsChanged());
        }
        return count;
    }

    /** Aperçu de partage de la version de travail, tel que le montreront WhatsApp et Facebook (US3). */
    @Transactional(readOnly = true)
    public SharePreview sharePreview(UUID id, Language language) {
        var item = read(id);
        var content = item.workingVersion();
        return new SharePreview(
                pageUrl(item.getSlug(), language),
                content.title().forLocale(language),
                content.summary().forLocale(language),
                shareImage(content.coverId()));
    }

    /** Nom de l'auteur ou du dernier modificateur. */
    public String nameOf(UUID user) {
        return user == null ? null : names.names(List.of(user)).get(user);
    }

    // ------------------------------------------------------------------ site

    @Override
    @Transactional(readOnly = true)
    public List<NewsDisplay.Card> latest(Language language, int limit) {
        return cache.read(
                "latest:" + language.code() + ":" + limit,
                () -> visible(language).stream()
                        .limit(limit)
                        .map(item -> card(item.getSlug(), item.contentPublished(), language))
                        .toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<NewsDisplay.Page> page(String slug, Language language) {
        return cache.read("page:" + language.code() + ":" + slug, () -> buildPage(slug, language));
    }

    private Optional<NewsDisplay.Page> buildPage(String slug, Language language) {
        var found = news.findBySlug(slug).filter(NewsItem::isOnline);
        if (found.isEmpty()) {
            return Optional.empty();
        }
        var item = found.get();
        var content = item.contentPublished();
        if (language == Language.AR && !content.arabicComplete()) {
            return Optional.empty();
        }
        var others = visible(language).stream()
                .filter(other -> !other.getId().equals(item.getId()))
                .limit(2)
                .map(other -> card(other.getSlug(), other.contentPublished(), language))
                .toList();
        return Optional.of(new NewsDisplay.Page(
                item.getSlug(),
                content.displayDate(),
                content.title().forLocale(language),
                content.summary().forLocale(language),
                cover(content.coverId(), language),
                NewsMarkdown.render(content.body().forLocale(language)),
                shareImage(content.coverId()),
                content.arabicComplete(),
                others));
    }

    @Override
    @Transactional(readOnly = true)
    public List<NewsTitle> titles() {
        return news.findAllRecentFirst().stream()
                .map(n -> new NewsTitle(n.getId(), titleOf(n)))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<String> missingArabic() {
        return news.findOnline().stream()
                .filter(item -> !item.contentPublished().arabicComplete())
                .map(item -> item.contentPublished().title().fr())
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<String> publicPaths() {
        var paths = new ArrayList<String>();
        for (var item : news.findOnline()) {
            paths.add("/" + Language.FR.code() + PUBLIC_PATH + item.getSlug());
            if (item.contentPublished().arabicComplete()) {
                paths.add("/" + Language.AR.code() + PUBLIC_PATH + item.getSlug());
            }
        }
        return paths;
    }

    /** Actualités en ligne affichables dans la langue : en arabe, seulement celles dont l'arabe est complet. */
    private List<NewsItem> visible(Language language) {
        return news.findOnline().stream()
                .filter(item ->
                        language != Language.AR || item.contentPublished().arabicComplete())
                .toList();
    }

    private NewsDisplay.Card card(String slug, NewsContent content, Language language) {
        return new NewsDisplay.Card(
                slug,
                content.displayDate(),
                content.title().forLocale(language),
                content.summary().forLocale(language),
                cover(content.coverId(), language));
    }

    // ------------------------------------------------------------------ outils

    private String pageUrl(String slug, Language language) {
        return siteUrl + "/" + language.code() + PUBLIC_PATH + slug;
    }

    /** Image de partage en adresse absolue (WhatsApp l'exige), ou {@code null} sans couverture. */
    private ShareImage shareImage(UUID coverId) {
        if (coverId == null) {
            return null;
        }
        return mediaApi.shareImage(coverId)
                .map(image -> new ShareImage(absolute(image.url()), image.width(), image.height()))
                .orElse(null);
    }

    private String absolute(String url) {
        return url.startsWith("/") ? siteUrl + url : url;
    }

    /** L'image prête à afficher, ou {@code null} sans couverture ou si le média a disparu. */
    private PublicImage cover(UUID coverId, Language language) {
        if (coverId == null || mediaApi.slotOf(coverId).isEmpty()) {
            return null;
        }
        return mediaApi.image(coverId, language);
    }

    private NewsContent validForSave(NewsContent raw) {
        var normalization = NewsValidation.normalize(raw);
        var errors = new ArrayList<>(normalization.errors());
        errors.addAll(verifyCover(normalization.content().coverId()));
        require(errors);
        return normalization.content();
    }

    private List<FieldError> publicationErrors(NewsContent content) {
        var errors = new ArrayList<>(NewsValidation.forPublication(content));
        errors.addAll(verifyCover(content.coverId()));
        return errors;
    }

    /** La couverture choisie existe et est prévue pour une actualité ; {@link NewsValidation#forPublication} l'exige. */
    private List<FieldError> verifyCover(UUID coverId) {
        if (coverId == null) {
            return List.of();
        }
        var slot = mediaApi.slotOf(coverId);
        if (slot.isEmpty()) {
            return List.of(new FieldError(COVER_FIELD, "Image inconnue"));
        }
        if (!COVER_SLOT.equals(slot.get())) {
            return List.of(new FieldError(COVER_FIELD, "Cette image n'est pas prévue pour une actualité"));
        }
        return List.of();
    }

    private NewsItem readForUpdate(UUID id, int version) {
        var item = read(id);
        if (item.getVersion() != version) {
            throw conflict(item);
        }
        return item;
    }

    private NewsItem persist(NewsItem item) {
        try {
            return news.saveAndFlush(item);
        } catch (OptimisticLockingFailureException e) {
            throw conflict(item);
        } catch (DataIntegrityViolationException e) {
            // Deux créations simultanées au même slug : la seconde est refusée, à refaire.
            throw new ApiError(
                    HttpStatus.CONFLICT, "Conflit", "Une actualité au même titre vient d'être créée. Réessayez.");
        }
    }

    private ApiError conflict(NewsItem item) {
        return new ApiError(HttpStatus.CONFLICT, "Conflit de version", MESSAGE_CONFLICT)
                .with("updatedBy", nameOf(item.getUpdatedBy()))
                .with(
                        "updatedAt",
                        item.getUpdatedAt() == null ? null : item.getUpdatedAt().toString());
    }

    private static ApiError notFound() {
        return new ApiError(
                HttpStatus.NOT_FOUND, "Actualité introuvable", "Cette actualité n'existe pas ou a été supprimée.");
    }

    private static void require(List<FieldError> errors) {
        if (!errors.isEmpty()) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Saisie invalide",
                    "Certains champs sont invalides ; rien n'a été enregistré.",
                    null,
                    errors);
        }
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    private void trace(
            UUID actor, String action, NewsItem item, String what, String complement, List<ActivityChange> changes) {
        events.publishEvent(new ActivityPerformed(
                        actor,
                        action,
                        TYPE,
                        item.getId().toString(),
                        "Actualité « " + titleOf(item) + " » : " + what,
                        now())
                .withDetail(complement == null ? titleOf(item) : titleOf(item) + " · " + complement)
                .withChanges(changes));
    }

    private static String titleOf(NewsItem item) {
        var title = item.workingVersion().title().fr();
        return title == null ? "sans titre" : title;
    }
}
