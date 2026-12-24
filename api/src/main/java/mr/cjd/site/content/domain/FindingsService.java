package mr.cjd.site.content.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.FindingsApi;
import mr.cjd.site.content.api.FindingsDisplay;
import mr.cjd.site.content.api.FindingsDisplay.ExamResultDisplay;
import mr.cjd.site.content.api.FindingsDisplay.KeyFigureDisplay;
import mr.cjd.site.content.infra.FindingsCache;
import mr.cjd.site.content.infra.FindingsRepository;
import mr.cjd.site.content.infra.PreviewToken;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cycle Enregistrer / Aperçu / Publier du constat et des résultats (SPEC 005), sur le modèle de l'accroche. */
@Service
public class FindingsService implements FindingsApi {

    static final String TYPE = "FINDINGS";
    static final String SAVED_LABEL = "Constat et résultats : version de travail enregistrée";
    static final String PUBLISHED_LABEL = "Constat et résultats : publiés";
    static final String MESSAGE_CONFLICT = "Une autre personne a modifié le constat. Rechargez la page.";
    /** Ancre de la section sur la page d'accueil : l'aperçu s'ouvre dessus. */
    static final String ANCHOR = "#findings";

    /** Lien d'aperçu : l'adresse complète et l'instant où elle cesse de fonctionner. */
    public record PreviewLink(String url, Instant expiresAt) {}

    private final FindingsRepository findings;
    private final FindingsCache cache;
    private final PreviewToken tokens;
    private final UserNames names;
    private final JdbcClient jdbc;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final String urlSite;

    FindingsService(
            FindingsRepository findings,
            FindingsCache cache,
            PreviewToken tokens,
            UserNames names,
            JdbcClient jdbc,
            ApplicationEventPublisher events,
            Clock clock,
            @Value("${cjd.site-url}") String urlSite) {
        this.findings = findings;
        this.cache = cache;
        this.tokens = tokens;
        this.names = names;
        this.jdbc = jdbc;
        this.events = events;
        this.clock = clock;
        this.urlSite = urlSite.endsWith("/") ? urlSite.substring(0, urlSite.length() - 1) : urlSite;
    }

    @Transactional(readOnly = true)
    public Findings read() {
        return findings.readUnique();
    }

    /**
     * Enregistre la version de travail ; le site ne change pas. Atomique : une seule erreur et rien n'est écrit
     * (FR-017). Chaque enregistrement accepté, modifié ou non, est inscrit au journal (SC-007).
     */
    @Transactional
    public Findings save(int version, FindingsContent raw, UUID actor) {
        var current = findings.readUnique();
        verifyVersion(current, version);
        var normalization = FindingsValidation.normalize(raw);
        require(normalization.errors());
        var before = current.workingVersion();
        current.saveDraft(normalization.content(), actor, now());
        var saved = persist(current);
        trace(actor, "findings.saved", SAVED_LABEL, "Version de travail", changes(before, normalization.content()));
        return saved;
    }

    /**
     * Remplace la version publiée par la version de travail, dans une transaction ; vide le cache public après
     * validation et journalise. Refusée tant que les champs français requis manquent (FR-012).
     */
    @Transactional
    public Findings publish(int version, UUID actor) {
        var current = findings.readUnique();
        verifyVersion(current, version);
        if (!current.hasDraft()) {
            throw new ApiError(HttpStatus.CONFLICT, "Rien à publier", "Aucune modification à publier");
        }
        var normalization = FindingsValidation.normalize(current.workingVersion());
        var errors = new ArrayList<>(normalization.errors());
        errors.addAll(FindingsValidation.forPublication(normalization.content()));
        require(errors);
        current.publish(actor, now());
        var published = persist(current);
        events.publishEvent(new PublishedFindings());
        trace(actor, "findings.published", PUBLISHED_LABEL, "Mise en ligne", List.of());
        return published;
    }

    /** Adresse d'aperçu de la version de travail, ouverte sur la section, avec un jeton court de finalité « findings ». */
    public PreviewLink linkPreview(Language language) {
        var expiration = tokens.expirationFromNow();
        var token = tokens.create(PreviewToken.FINDINGS, expiration);
        return new PreviewLink(urlSite + "/" + language.code() + "?preview=" + token + ANCHOR, expiration);
    }

    @Override
    @Transactional(readOnly = true)
    public FindingsDisplay display(Language language, String tokenPreview) {
        if (tokenPreview != null && tokens.verify(tokenPreview, PreviewToken.FINDINGS)) {
            return build(findings.readUnique().workingVersion(), language, true); // jamais en cache
        }
        return cache.read(language, () -> build(findings.readUnique().contentPublished(), language, false));
    }

    @Override
    @Transactional(readOnly = true)
    public int toConfirmCount() {
        return findings.readUnique().contentPublished().toConfirmCount();
    }

    /** Ce que voit le site : éléments sans libellé dans la langue demandée omis (FR-014). */
    private static FindingsDisplay build(FindingsContent content, Language language, boolean preview) {
        var keyFigures = content.keyFigures().stream()
                .filter(f -> f.value() != null && f.label().forLocale(language) != null)
                .map(f -> new KeyFigureDisplay(f.value(), f.label().forLocale(language)))
                .toList();
        var examResults = content.examResults().stream()
                .filter(r ->
                        r.admitted() != null && r.total() != null && r.label().forLocale(language) != null)
                .map(r ->
                        new ExamResultDisplay(r.admitted(), r.total(), r.label().forLocale(language), r.toConfirm()))
                .toList();
        return new FindingsDisplay(
                content.title().forLocale(language),
                content.explanation().forLocale(language),
                keyFigures,
                examResults,
                preview);
    }

    /** Instant tronqué à la microseconde, précision de la base : la réponse reflète ce qui sera relu. */
    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    private Findings persist(Findings current) {
        try {
            return findings.saveAndFlush(current);
        } catch (OptimisticLockingFailureException e) {
            throw conflict(); // deux enregistrements simultanés : le second est refusé (FR-018)
        }
    }

    private void verifyVersion(Findings current, int version) {
        if (current.getVersion() != version) {
            throw conflict();
        }
    }

    /** 409 avec l'auteur et l'heure de la dernière modification, relus en base (l'entité peut être périmée). */
    private ApiError conflict() {
        var line = jdbc.sql("select updated_by, updated_at from findings where id = 1")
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
        events.publishEvent(
                new ActivityPerformed(actor, action, TYPE, String.valueOf(FindingsRepository.ID), label, now())
                        .withDetail(detail)
                        .withChanges(changes));
    }

    private static List<ActivityChange> changes(FindingsContent before, FindingsContent after) {
        var was = before == null ? FindingsContent.EMPTY : before;
        return ActivityChange.collect()
                .maskedText("titre", was.title(), after.title())
                .maskedText("explication", was.explanation(), after.explanation())
                .masked("chiffres clés", was.keyFigures(), after.keyFigures())
                .masked("résultats d'examens", was.examResults(), after.examResults())
                .list();
    }
}
