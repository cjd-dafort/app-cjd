package mr.cjd.site.content.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.AboutApi;
import mr.cjd.site.content.api.AboutDisplay;
import mr.cjd.site.content.infra.AboutCache;
import mr.cjd.site.content.infra.AboutRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Bloc « Qui sommes-nous » (SPEC 008, FR-006). Publication immédiate : l'enregistrement est visible sur le site au plus
 * 60 secondes plus tard (cache vidé après validation) ; il est journalisé et protégé contre l'écrasement par la version.
 */
@Service
public class AboutService implements AboutApi {

    static final String TYPE = "ABOUT";

    private final AboutRepository about;
    private final AboutCache cache;
    private final UserNames names;
    private final JdbcClient jdbc;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    AboutService(
            AboutRepository about,
            AboutCache cache,
            UserNames names,
            JdbcClient jdbc,
            ApplicationEventPublisher events,
            Clock clock) {
        this.about = about;
        this.cache = cache;
        this.names = names;
        this.jdbc = jdbc;
        this.events = events;
        this.clock = clock;
    }

    /** Le bloc avec ses missions déjà chargées : les contrôleurs le lisent hors transaction. */
    @Transactional(readOnly = true)
    public About read() {
        var block = about.findById(About.ID).orElseThrow();
        block.getMissions();
        return block;
    }

    /** Remplace le bloc et la liste des missions ; 409 si la version a changé depuis le chargement. */
    @Transactional
    public About edit(int version, AboutValidation.Raw raw, UUID actor) {
        var current = read();
        if (current.getVersion() != version) {
            throw conflict();
        }
        var content = AboutValidation.clean(raw);
        var changes = changes(current, content);
        current.edit(content, actor, now());
        About saved;
        try {
            saved = about.saveAndFlush(current);
        } catch (OptimisticLockingFailureException e) {
            throw conflict();
        }
        events.publishEvent(new AboutChanged());
        events.publishEvent(
                new ActivityPerformed(actor, "about.edited", TYPE, "1", "Qui sommes-nous : texte modifié", now())
                        .withDetail("Textes de la section")
                        .withChanges(changes));
        return saved;
    }

    /** À calculer avant la mise à jour : l'entité est modifiée sur place. */
    private static List<ActivityChange> changes(About before, AboutContent after) {
        return ActivityChange.collect()
                .masked("titre (français)", before.getTitleFr(), after.titleFr())
                .masked("titre (arabe)", before.getTitleAr(), after.titleAr())
                .masked("présentation (français)", before.getPresentationFr(), after.presentationFr())
                .masked("présentation (arabe)", before.getPresentationAr(), after.presentationAr())
                .masked("vision (français)", before.getVisionFr(), after.visionFr())
                .masked("vision (arabe)", before.getVisionAr(), after.visionAr())
                .masked("zone d'action (français)", before.getActionAreaFr(), after.actionAreaFr())
                .masked("zone d'action (arabe)", before.getActionAreaAr(), after.actionAreaAr())
                .masked(
                        "missions",
                        before.getMissions().stream()
                                .map(m -> new AboutContent.Mission(m.getLabelFr(), m.getLabelAr()))
                                .toList(),
                        after.missions())
                .list();
    }

    public String authorName(UUID id) {
        return id == null ? null : names.names(List.of(id)).get(id);
    }

    @Override
    @Transactional(readOnly = true)
    public AboutDisplay display(Language language) {
        return cache.read(language, () -> build(read(), language));
    }

    private static AboutDisplay build(About block, Language language) {
        boolean arabic = language == Language.AR;
        var missions = block.getMissions().stream()
                .map(m -> arabic ? m.getLabelAr() : m.getLabelFr())
                .filter(label -> label != null)
                .toList();
        return new AboutDisplay(
                arabic ? block.getTitleAr() : block.getTitleFr(),
                arabic ? block.getPresentationAr() : block.getPresentationFr(),
                arabic ? block.getVisionAr() : block.getVisionFr(),
                arabic ? block.getActionAreaAr() : block.getActionAreaFr(),
                missions);
    }

    /** 409 avec l'auteur et l'heure de la dernière modification, relus <b>en base</b> (l'entité peut être périmée). */
    private ApiError conflict() {
        var line = jdbc.sql("select updated_by, updated_at from about where id = 1")
                .query((rs, n) -> new Object[] {rs.getObject("updated_by", UUID.class), rs.getTimestamp("updated_at")})
                .single();
        var author = (UUID) line[0];
        var when = line[1] == null
                ? null
                : ((java.sql.Timestamp) line[1]).toInstant().toString();
        return new ApiError(
                        HttpStatus.CONFLICT,
                        "Conflit de version",
                        "Un autre utilisateur a modifié ce texte. Rechargez la page.")
                .with("updatedBy", authorName(author))
                .with("updatedAt", when);
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }
}
