package mr.cjd.site.content.domain;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.HeroApi;
import mr.cjd.site.content.api.HeroDisplay;
import mr.cjd.site.content.infra.HeroCache;
import mr.cjd.site.content.infra.HeroRepository;
import mr.cjd.site.content.infra.PreviewToken;
import mr.cjd.site.media.api.MediaApi;
import mr.cjd.site.media.api.PublicImage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cycle Enregistrer / Aperçu / Publier de l'accroche de la page d'accueil (SPEC 004). */
@Service
public class HeroService implements HeroApi {

    static final String TYPE = "HERO";
    static final String SAVED_LABEL = "Accroche de la page d'accueil : version de travail enregistrée";
    static final String PUBLISHED_LABEL = "Accroche de la page d'accueil : publiée";
    static final String PHOTO_FIELD = "photoId";
    static final String PHOTO_SLOT = "HERO";
    static final String MESSAGE_CONFLICT = "Une autre personne a modifié l'accroche. Rechargez la page.";

    /** Lien d'aperçu : l'adresse complète et l'instant où elle cesse de fonctionner. */
    public record PreviewLink(String url, Instant expiresAt) {}

    private final HeroRepository hero;
    private final HeroCache cache;
    private final PreviewToken tokens;
    private final MediaApi mediaApi;
    private final UserNames names;
    private final JdbcClient jdbc;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final String urlSite;

    HeroService(
            HeroRepository hero,
            HeroCache cache,
            PreviewToken tokens,
            MediaApi mediaApi,
            UserNames names,
            JdbcClient jdbc,
            ApplicationEventPublisher events,
            Clock clock,
            @Value("${cjd.site-url}") String urlSite) {
        this.hero = hero;
        this.cache = cache;
        this.tokens = tokens;
        this.mediaApi = mediaApi;
        this.names = names;
        this.jdbc = jdbc;
        this.events = events;
        this.clock = clock;
        this.urlSite = urlSite.endsWith("/") ? urlSite.substring(0, urlSite.length() - 1) : urlSite;
    }

    @Transactional(readOnly = true)
    public Hero read() {
        return hero.readUnique();
    }

    /**
     * Enregistre la version de travail ; le site ne change pas. Atomique : une seule erreur et rien n'est écrit (FR-014).
     * Chaque enregistrement accepté, modifié ou non, est inscrit au journal (SC-006).
     */
    @Transactional
    public Hero save(int version, HeroContent raw, UUID actor) {
        var current = hero.readUnique();
        verifyVersion(current, version);
        var normalization = HeroValidation.normalize(raw);
        var errors = new java.util.ArrayList<>(normalization.errors());
        errors.addAll(verifyPhoto(normalization.content().photoId()));
        require(errors);
        var before = current.workingVersion();
        current.saveDraft(normalization.content(), actor, now());
        var saved = save(current);
        trace(actor, "hero.saved", SAVED_LABEL, "Version de travail", changes(before, normalization.content()));
        return saved;
    }

    /**
     * Remplace la version publiée par la version de travail, dans une transaction, vide le cache public après validation
     * et journalise. Refusée tant que les champs français ne sont pas complets (FR-017).
     */
    @Transactional
    public Hero publish(int version, UUID actor) {
        var current = hero.readUnique();
        verifyVersion(current, version);
        if (!current.hasDraft()) {
            throw new ApiError(HttpStatus.CONFLICT, "Rien à publier", "Aucune modification à publier");
        }
        var normalization = HeroValidation.normalize(current.workingVersion());
        var errors = new java.util.ArrayList<>(normalization.errors());
        errors.addAll(HeroValidation.forPublication(normalization.content()));
        errors.addAll(verifyPhoto(normalization.content().photoId()));
        errors.addAll(verifyPhotoForPublish(normalization.content().photoId()));
        require(errors);
        current.publish(actor, now());
        var published = save(current);
        events.publishEvent(new PublishedHero());
        trace(actor, "hero.published", PUBLISHED_LABEL, "Mise en ligne", List.of());
        return published;
    }

    /** Adresse d'aperçu de la version de travail, dans la langue demandée, avec un jeton court (R-04). */
    public PreviewLink linkPreview(Language language) {
        var expiration = tokens.expirationFromNow();
        return new PreviewLink(
                urlSite + "/" + language.code() + "?preview=" + tokens.create(PreviewToken.HERO, expiration),
                expiration);
    }

    @Override
    @Transactional(readOnly = true)
    public HeroDisplay display(Language language, String tokenPreview) {
        if (tokenPreview != null && tokens.verify(tokenPreview, PreviewToken.HERO)) {
            return build(hero.readUnique().workingVersion(), language, true); // jamais en cache
        }
        return cache.read(language, () -> build(hero.readUnique().contentPublished(), language, false));
    }

    private HeroDisplay build(HeroContent content, Language language, boolean preview) {
        return new HeroDisplay(
                content.title().forLocale(language),
                content.highlightedWord().forLocale(language),
                content.intro().forLocale(language),
                content.button1().forLocale(language),
                content.button2().forLocale(language),
                photo(content.photoId(), language),
                preview);
    }

    /**
     * L'image prête à afficher, ou {@code null} sans photo ou si le média a disparu (jamais d'image cassée). L'existence
     * est vérifiée d'abord : une exception de {@code MediaApi.image} marquerait la transaction de lecture « à annuler »,
     * même rattrapée, et la réponse publique deviendrait une erreur 500.
     */
    private PublicImage photo(UUID photoId, Language language) {
        if (photoId == null || mediaApi.slotOf(photoId).isEmpty()) {
            return null;
        }
        return mediaApi.image(photoId, language);
    }

    /** La photo choisie existe et est prévue pour l'accroche (format 3:2, FR-008). Le brouillon peut rester sans photo. */
    private List<FieldError> verifyPhoto(UUID photoId) {
        if (photoId == null) {
            return List.of();
        }
        var slot = mediaApi.slotOf(photoId);
        if (slot.isEmpty()) {
            return List.of(new FieldError(PHOTO_FIELD, "Photo inconnue"));
        }
        if (!PHOTO_SLOT.equals(slot.get())) {
            return List.of(new FieldError(PHOTO_FIELD, "Cette photo n'est pas prévue pour l'accroche"));
        }
        return List.of();
    }

    /** Pour publier : une photo, avec sa description française (SPEC 003, FR-009) et sa description arabe (FR-017). */
    private List<FieldError> verifyPhotoForPublish(UUID photoId) {
        if (photoId == null) {
            return List.of(new FieldError(PHOTO_FIELD, "Choisissez une photo pour publier"));
        }
        if (mediaApi.slotOf(photoId).isEmpty()) {
            return List.of(); // déjà signalée par verifierPhoto
        }
        var errors = new java.util.ArrayList<FieldError>();
        if (!mediaApi.withoutFrDescription(List.of(photoId)).isEmpty()) {
            errors.add(new FieldError(PHOTO_FIELD, "Description française manquante"));
        } else if (mediaApi.image(photoId, Language.AR).missingAlt()) {
            errors.add(new FieldError(PHOTO_FIELD, "Description arabe manquante"));
        }
        return errors;
    }

    /** Instant tronqué à la microseconde, précision de la base : la réponse reflète ce qui sera relu. */
    private Instant now() {
        return clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
    }

    private Hero save(Hero current) {
        try {
            return hero.saveAndFlush(current);
        } catch (OptimisticLockingFailureException e) {
            throw conflict(); // deux enregistrements simultanés : le second est refusé (FR-016)
        }
    }

    private void verifyVersion(Hero current, int version) {
        if (current.getVersion() != version) {
            throw conflict();
        }
    }

    /**
     * 409 avec l'auteur et l'heure de la dernière modification, lus **en base** (et non dans l'entité, périmée quand
     * l'enregistrement concurrent vient de gagner).
     */
    private ApiError conflict() {
        var line = jdbc.sql("select updated_by, updated_at from hero where id = 1")
                .query((rs, n) -> new Object[] {rs.getObject("updated_by", UUID.class), rs.getTimestamp("updated_at")})
                .single();
        var author = (UUID) line[0];
        var name = author == null ? null : names.names(List.of(author)).get(author);
        var when = line[1] == null
                ? null
                : ((java.sql.Timestamp) line[1]).toInstant().toString();
        return new ApiError(HttpStatus.CONFLICT, "Conflit de version", MESSAGE_CONFLICT)
                .with("updatedBy", name)
                .with("updatedAt", when);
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

    private void trace(UUID actor, String action, String label, String detail, List<ActivityChange> changes) {
        events.publishEvent(new ActivityPerformed(actor, action, TYPE, String.valueOf(HeroRepository.ID), label, now())
                .withDetail(detail)
                .withChanges(changes));
    }

    private static List<ActivityChange> changes(HeroContent before, HeroContent after) {
        var was = before == null ? HeroContent.EMPTY : before;
        return ActivityChange.collect()
                .maskedText("titre", was.title(), after.title())
                .maskedText("mot mis en valeur", was.highlightedWord(), after.highlightedWord())
                .maskedText("introduction", was.intro(), after.intro())
                .maskedText("premier bouton", was.button1(), after.button1())
                .maskedText("second bouton", was.button2(), after.button2())
                .masked("photo", was.photoId(), after.photoId())
                .list();
    }
}
