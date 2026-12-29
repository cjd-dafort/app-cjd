package mr.cjd.site.content.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.ActionsApi;
import mr.cjd.site.content.api.ActionsDisplay;
import mr.cjd.site.content.infra.ActionRepository;
import mr.cjd.site.content.infra.ActionRevisionRepository;
import mr.cjd.site.content.infra.ActionsCache;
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

/** Actions du club : liste, cycle Enregistrer / Aperçu / Publier par action, ordre, affichage public (SPEC 006). */
@Service
public class ActionService implements ActionsApi {

    static final String TYPE = "ACTION";
    static final String PHOTO_FIELD = "photoId";
    static final String PHOTO_SLOT = "ACTION";
    static final String MESSAGE_CONFLICT = "Une autre personne a modifié cette action. Rechargez-la.";

    /** Lien d'aperçu : l'adresse complète et l'instant où elle cesse de fonctionner. */
    public record PreviewLink(String url, Instant expiresAt) {}

    /** Résultat d'une publication : l'action et les titres des actions qui ont perdu la mise en avant. */
    public record Publication(Action action, List<String> unfeatured) {}

    private final ActionRepository actions;
    private final ActionRevisionRepository revisions;
    private final ActionsCache cache;
    private final PreviewToken tokens;
    private final MediaApi mediaApi;
    private final UserNames names;
    private final JdbcClient jdbc;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final String urlSite;

    ActionService(
            ActionRepository actions,
            ActionRevisionRepository revisions,
            ActionsCache cache,
            PreviewToken tokens,
            MediaApi mediaApi,
            UserNames names,
            JdbcClient jdbc,
            ApplicationEventPublisher events,
            Clock clock,
            @Value("${cjd.site-url}") String urlSite) {
        this.actions = actions;
        this.revisions = revisions;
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
    public List<Action> list() {
        return actions.findAll();
    }

    @Transactional(readOnly = true)
    public Action read(UUID id) {
        return actions.findById(id).orElseThrow(ActionService::notFound);
    }

    /** Années proposées, la plus récente d'abord (R-04). */
    public List<SchoolYear> schoolYears() {
        return SchoolYear.available(clock);
    }

    public SchoolYear currentSchoolYear() {
        return SchoolYear.current(clock);
    }

    /** Vignette de la photo (version française de la description), ou {@code null}. */
    @Transactional(readOnly = true)
    public PublicImage thumbnail(UUID photoId) {
        return photo(photoId, Language.FR);
    }

    /** Crée une action brouillon ; le site ne change pas. */
    @Transactional
    public Action create(ActionContent raw, UUID actor) {
        var content = validForSave(raw);
        var action = Action.create(content, actor, now());
        var created = actions.saveAndFlush(action);
        revisions.save(ActionRevision.of(created, RevisionKind.CREATED, actor, now()));
        trace(actor, "action.created", created, "créée", List.of());
        return created;
    }

    /** Enregistre la version de travail ; le site ne change pas. Atomique : une erreur et rien n'est écrit. */
    @Transactional
    public Action save(UUID id, int version, ActionContent raw, UUID actor) {
        var action = readForUpdate(id, version);
        var content = validForSave(raw);
        var before = action.workingVersion();
        boolean changed = action.saveDraft(content, actor, now());
        var saved = save(action);
        if (changed) {
            revisions.save(ActionRevision.of(saved, RevisionKind.SAVED, actor, now()));
        }
        trace(actor, "action.saved", saved, "version de travail enregistrée", changes(before, content));
        return saved;
    }

    /**
     * Met la version de travail en ligne. Refusée tant que la description, la photo ou sa description manquent en
     * français ; l'arabe ne bloque pas (SPEC 006.3, FR-005). Une action mise en avant retire la mise en avant des autres actions de son année (FR-008).
     */
    @Transactional
    public Publication publish(UUID id, int version, UUID actor) {
        lockActions(); // publier une action à la une et mettre une autre à la une se suivent (409, jamais 500)
        var action = readForUpdate(id, version);
        if (!action.hasDraft()) {
            throw new ApiError(HttpStatus.CONFLICT, "Rien à publier", "Aucune modification à publier");
        }
        var normalization = ActionValidation.normalize(action.workingVersion(), clock);
        var errors = new ArrayList<>(normalization.errors());
        var content = normalization.content();
        errors.addAll(ActionValidation.forPublication(content));
        errors.addAll(verifyPhoto(content.photoId()));
        errors.addAll(verifyPhotoForPublish(content.photoId()));
        require(errors);

        var unfeatured = List.<String>of();
        if (losesFeaturedByMoving(action)) {
            action.keepFeaturedOutOfNewYear();
        } else if (content.featured()) {
            unfeatured = unfeatureOthers(content.schoolYear(), id);
        }
        int nextPosition = actions.maxPosition(content.schoolYear()) + 1;
        action.publish(actor, now(), nextPosition);
        var published = save(action);
        revisions.save(ActionRevision.of(published, RevisionKind.PUBLISHED, actor, now()));
        events.publishEvent(new ActionsChanged());
        trace(actor, "action.published", published, "publiée", List.of());
        return new Publication(published, unfeatured);
    }

    /**
     * Met une action à la une de son année, ou l'en retire (SPEC 006.3, R-05). Réglage direct, comme l'ordre : le site
     * change aussitôt si l'action est en ligne ; un brouillon le garde pour sa publication.
     */
    @Transactional
    public Publication defineFeatured(UUID id, int version, boolean featured, UUID actor) {
        lockActions();
        var action = readForUpdate(id, version);
        var unfeatured = featured && action.isOnline() ? unfeatureOthers(action.groupYear(), id) : List.<String>of();
        if (!action.defineFeatured(featured, actor, now())) {
            return new Publication(action, unfeatured);
        }
        var saved = save(action);
        if (saved.isOnline()) {
            events.publishEvent(new ActionsChanged());
        } else {
            revisions.save(ActionRevision.of(saved, RevisionKind.SAVED, actor, now()));
        }
        var year = new SchoolYear(saved.groupYear()).label();
        var what = featured
                ? "mise à la une de " + year
                        + (unfeatured.isEmpty() ? "" : ", à la place de « " + String.join(" », « ", unfeatured) + " »")
                : "retirée de la une de " + year;
        trace(actor, featured ? "action.featured" : "action.unfeatured", saved, what, List.of());
        return new Publication(saved, unfeatured);
    }

    /** Retire la mise en avant des autres actions en ligne de l'année ; renvoie leurs titres français. */
    private List<String> unfeatureOthers(int year, UUID id) {
        var titles = new ArrayList<String>();
        for (var other : actions.findFeatured(year)) {
            if (!other.getId().equals(id)) {
                other.unfeature();
                titles.add(other.contentPublished().title().fr());
                actions.saveAndFlush(other); // avant l'autre action : l'index unique est vérifié ligne à ligne
            }
        }
        return titles;
    }

    /**
     * Vrai si une action en ligne à la une change d'année alors que la nouvelle année a déjà la sienne : elle quitte la
     * une de l'ancienne année sans prendre la place de l'autre (SPEC 006, cas limites).
     */
    private boolean losesFeaturedByMoving(Action action) {
        var content = action.workingVersion();
        return action.isOnline()
                && action.contentPublished().featured()
                && content.featured()
                && content.schoolYear() != action.groupYear()
                && !actions.findFeatured(content.schoolYear()).isEmpty();
    }

    /** Retire l'action du site ; elle redevient un brouillon et garde son contenu (FR-013). */
    @Transactional
    public Action unpublish(UUID id, int version, UUID actor) {
        var action = readForUpdate(id, version);
        if (!action.isOnline()) {
            throw new ApiError(HttpStatus.CONFLICT, "Déjà hors ligne", "Cette action n'est pas publiée.");
        }
        action.unpublish(actor, now());
        var saved = save(action);
        events.publishEvent(new ActionsChanged());
        trace(actor, "action.unpublished", saved, "dépubliée", List.of());
        return saved;
    }

    /** Supprime définitivement l'action (administrateurs, vérifié aussi par la sécurité d'URL). */
    @Transactional
    public void delete(UUID id, UUID actor) {
        var action = read(id);
        boolean online = action.isOnline();
        var title = action.workingVersion().title().fr();
        actions.delete(action);
        actions.flush();
        if (online) {
            events.publishEvent(new ActionsChanged());
        }
        events.publishEvent(new ActivityPerformed(
                        actor, "action.deleted", TYPE, id.toString(), "Action « " + title + " » : supprimée", now())
                .withDetail(titleOf(action.workingVersion().title())));
    }

    /**
     * Nouvel ordre des actions d'une année, appliqué directement au site (R-05). {@code ids} doit contenir exactement les
     * actions rangées dans cette année ; sinon la liste a changé ailleurs et l'écran doit la recharger.
     */
    @Transactional
    public void reorder(int year, List<UUID> ids, UUID actor) {
        // Verrou sur les lignes : une création ou un changement d'année concurrent attend la fin du réordonnancement.
        jdbc.sql("select id from action for update").query(UUID.class).list();
        var inYear =
                actions.findAll().stream().filter(a -> a.groupYear() == year).toList();
        var expected = new HashSet<UUID>();
        inYear.forEach(a -> expected.add(a.getId()));
        if (ids.size() != expected.size() || !expected.equals(new HashSet<>(ids))) {
            throw new ApiError(
                    HttpStatus.CONFLICT, "Liste périmée", "La liste des actions a changé. Rechargez la page.");
        }
        // Mise à jour directe : l'ordre ne change ni la version (pas de conflit avec une édition en cours) ni l'auteur.
        for (int i = 0; i < ids.size(); i++) {
            jdbc.sql("update action set position = :position where id = :id")
                    .param("position", i)
                    .param("id", ids.get(i))
                    .update();
        }
        events.publishEvent(new ActionsChanged());
        events.publishEvent(new ActivityPerformed(
                        actor,
                        "action.reordered",
                        TYPE,
                        String.valueOf(year),
                        "Actions " + new SchoolYear(year).label() + " : ordre modifié",
                        now())
                .withDetail("Année scolaire " + new SchoolYear(year).label()));
    }

    // --- Historique des versions (SPEC 006.2) ---------------------------------------------------------------------

    /** Rôle d'une version dans l'historique : calculé à la lecture, jamais stocké (data-model, « États calculés »). */
    public enum RevisionRole {
        /** Version de travail non publiée. */
        WORKING,
        /** Version actuellement en ligne. */
        ONLINE,
        /** Ancienne version : seule restaurable. */
        PAST
    }

    /** Une ligne de l'historique : la version, son rôle et ce qui a changé par rapport à la précédente. */
    public record RevisionEntry(
            ActionRevision revision,
            RevisionRole role,
            boolean firstPublication,
            boolean initial,
            Instant restoredFromDate,
            List<RevisionChanges.Change> changes) {

        public boolean restorable() {
            return role == RevisionRole.PAST;
        }
    }

    /** Une page de l'historique ; {@code hasMore} indique qu'il reste des versions plus anciennes. */
    public record RevisionPage(List<RevisionEntry> items, boolean hasMore) {}

    /** Résultat d'une restauration. {@code unchanged} : la version était déjà la version de travail, rien n'est écrit. */
    public record Restoration(Action action, boolean unchanged, boolean photoMissing) {}

    static final int PAGE_SIZE = 20;

    /**
     * Versions d'une action, de la plus récente à la plus ancienne, par pages de {@value #PAGE_SIZE}. {@code before}
     * est l'identifiant de la dernière version déjà reçue (curseur). Un enregistrement publié tel quel juste après
     * n'est pas listé ({@link #publishedAsIs}).
     */
    @Transactional(readOnly = true)
    public RevisionPage history(UUID id, UUID before) {
        var action = read(id);
        var all = revisions.findByActionIdOrderByIdDesc(id);
        var entries = new ArrayList<>(entries(action, all));
        entries.removeIf(e -> publishedAsIs(all, all.indexOf(e.revision())));
        int start = 0;
        if (before != null) {
            start = -1;
            for (int i = 0; i < entries.size(); i++) {
                if (entries.get(i).revision().getId().equals(before)) {
                    start = i + 1;
                    break;
                }
            }
            if (start < 0) {
                throw new ApiError(
                        HttpStatus.BAD_REQUEST, "Curseur inconnu", "Cette version n'appartient pas à l'action.");
            }
        }
        int end = Math.min(start + PAGE_SIZE, entries.size());
        return new RevisionPage(List.copyOf(entries.subList(start, end)), end < entries.size());
    }

    /**
     * Recopie une ancienne version dans la version de travail ; rien n'est publié (FR-006). Refusée pour la version de
     * travail et la version en ligne ; sans effet si le contenu est déjà celui de la version de travail.
     */
    @Transactional
    public Restoration restore(UUID id, UUID revisionId, int version, UUID actor) {
        var action = readForUpdate(id, version);
        var all = revisions.findByActionIdOrderByIdDesc(id);
        var entries = entries(action, all);
        var entry = entries.stream()
                .filter(e -> e.revision().getId().equals(revisionId))
                .findFirst()
                .orElseThrow(() -> new ApiError(
                        HttpStatus.NOT_FOUND, "Version introuvable", "Cette version n'existe pas pour cette action."));
        if (!entry.restorable()) {
            throw new ApiError(
                            HttpStatus.CONFLICT,
                            "Version non restaurable",
                            "Cette version est déjà la version de travail ou la version en ligne.")
                    .with("code", "REVISION_NOT_RESTORABLE");
        }
        var source = entry.revision().getContent();
        boolean photoMissing =
                source.photoId() != null && mediaApi.slotOf(source.photoId()).isEmpty();
        var restored = photoMissing ? withoutPhoto(source) : source;
        var content = validForRestore(restored);
        if (content.equals(action.workingVersion())) {
            return new Restoration(action, true, photoMissing);
        }
        var before = action.workingVersion();
        action.saveDraft(content, actor, now());
        var saved = save(action);
        revisions.save(ActionRevision.of(saved, RevisionKind.RESTORED, actor, now(), revisionId));
        events.publishEvent(new ActivityPerformed(
                        actor,
                        "action.restored",
                        TYPE,
                        id.toString(),
                        "Action « " + titleOf(saved.workingVersion().title()) + " » : version du "
                                + entry.revision()
                                        .getCreatedAt()
                                        .atZone(java.time.ZoneOffset.UTC)
                                        .toLocalDate()
                                + " restaurée",
                        now())
                .withDetail(titleOf(saved.workingVersion().title()) + " · version du "
                        + ActivityChange.moment(entry.revision().getCreatedAt()))
                .withChanges(changes(before, content)));
        return new Restoration(saved, false, photoMissing);
    }

    private static ActionContent withoutPhoto(ActionContent c) {
        return new ActionContent(
                null,
                c.date(),
                c.schoolYear(),
                c.place(),
                c.title(),
                c.description(),
                c.shortNote(),
                c.featured(),
                c.results());
    }

    /**
     * Rôles, résumés et indicateurs de toutes les versions, de la plus récente à la plus ancienne (R-03, R-04). La
     * version en ligne est la dernière publication si l'action est en ligne ; la version de travail est la plus récente
     * si elle n'est pas en ligne et que l'action a des modifications non publiées ou n'est pas publiée.
     */
    private List<RevisionEntry> entries(Action action, List<ActionRevision> all) {
        if (all.isEmpty()) {
            return List.of();
        }
        var byId = new LinkedHashMap<UUID, ActionRevision>();
        all.forEach(r -> byId.put(r.getId(), r));
        ActionRevision online = null;
        if (action.isOnline()) {
            online = all.stream()
                    .filter(r -> r.getKind() == RevisionKind.PUBLISHED)
                    .findFirst()
                    .orElse(null);
        }
        var newest = all.get(0);
        boolean workingExists =
                action.getStatus() != mr.cjd.site.common.PublicationStatus.PUBLISHED && newest != online;
        var oldest = all.get(all.size() - 1);
        var firstPublished = all.stream()
                .filter(r -> r.getKind() == RevisionKind.PUBLISHED)
                .reduce((first, second) -> second)
                .orElse(null);
        var entries = new ArrayList<RevisionEntry>();
        for (int i = 0; i < all.size(); i++) {
            var revision = all.get(i);
            var role = revision == online
                    ? RevisionRole.ONLINE
                    : revision == newest && workingExists ? RevisionRole.WORKING : RevisionRole.PAST;
            boolean initial = revision == oldest && revision.getKind() != RevisionKind.CREATED;
            boolean firstPublication = revision == firstPublished && !initial;
            var changes = initial || revision.getKind() == RevisionKind.CREATED
                    ? List.<RevisionChanges.Change>of()
                    : changesOf(all, i);
            var restoredFrom = revision.getRestoredFromId() == null ? null : byId.get(revision.getRestoredFromId());
            entries.add(new RevisionEntry(
                    revision,
                    role,
                    firstPublication,
                    initial,
                    restoredFrom == null ? null : restoredFrom.getCreatedAt(),
                    changes));
        }
        return entries;
    }

    /**
     * Enregistrement dont la version suivante est la publication, par la même personne et sans autre changement : c'est
     * ce que laisse « Publier » avec une saisie non enregistrée. Il reste en base mais ferait doublon dans la liste
     * (FR-004). Gardé si l'auteur diffère, s'il est la plus ancienne version, ou si la publication ne montre pas tous
     * ses changements (première publication, retour à une valeur déjà en ligne) : aucune information n'est perdue.
     */
    private static boolean publishedAsIs(List<ActionRevision> all, int index) {
        if (index == 0 || index == all.size() - 1) {
            return false;
        }
        var revision = all.get(index);
        var next = all.get(index - 1);
        return revision.getKind() == RevisionKind.SAVED
                && next.getKind() == RevisionKind.PUBLISHED
                && Objects.equals(revision.getCreatedBy(), next.getCreatedBy())
                && RevisionChanges.between(revision.getContent(), next.getContent())
                        .isEmpty()
                && changesOf(all, index - 1).containsAll(changesOf(all, index));
    }

    /**
     * Une publication se compare à la publication précédente (ce qui a changé sur le site) ; les autres versions à la
     * version qui les précède.
     */
    private static List<RevisionChanges.Change> changesOf(List<ActionRevision> all, int index) {
        var revision = all.get(index);
        ActionRevision reference = null;
        for (int j = index + 1; j < all.size(); j++) {
            if (revision.getKind() != RevisionKind.PUBLISHED || all.get(j).getKind() == RevisionKind.PUBLISHED) {
                reference = all.get(j);
                break;
            }
        }
        return reference == null ? List.of() : RevisionChanges.between(reference.getContent(), revision.getContent());
    }

    /** Adresse d'aperçu de la version de travail d'une action, dans la langue demandée (R-07). */
    public PreviewLink linkPreview(UUID id, Language language) {
        read(id);
        var expiration = tokens.expirationFromNow();
        return new PreviewLink(
                urlSite + "/" + language.code() + "?preview=" + tokens.create(PreviewToken.forAction(id), expiration)
                        + "#actions",
                expiration);
    }

    @Override
    @Transactional(readOnly = true)
    public ActionsDisplay display(Language language, String tokenPreview) {
        var purpose = tokens.purposeOf(tokenPreview).filter(p -> p.startsWith(PreviewToken.ACTION_PREFIX));
        if (purpose.isPresent()) {
            try {
                var id = UUID.fromString(purpose.get().substring(PreviewToken.ACTION_PREFIX.length()));
                var previewed = actions.findById(id);
                if (previewed.isPresent()) {
                    return build(language, previewed.get()); // jamais en cache
                }
            } catch (IllegalArgumentException e) {
                // finalité mal formée : ignorée comme un jeton invalide
            }
        }
        return cache.read(language, () -> build(language, null));
    }

    /** Les actions en ligne ; {@code previewed}, s'il est donné, est montré dans sa version de travail. */
    private ActionsDisplay build(Language language, Action previewed) {
        record Entry(ActionContent content, int position, UUID id) {}
        var entries = new ArrayList<Entry>();
        for (var action : actions.findOnline()) {
            if (previewed == null || !action.getId().equals(previewed.getId())) {
                entries.add(new Entry(action.contentPublished(), action.getPosition(), action.getId()));
            }
        }
        if (previewed != null) {
            var content = previewed.workingVersion();
            if (losesFeaturedByMoving(previewed)) {
                content = content.withFeatured(false);
            }
            boolean sameYear = previewed.isOnline() && content.schoolYear() == previewed.groupYear();
            entries.add(new Entry(content, sameYear ? previewed.getPosition() : Integer.MAX_VALUE, previewed.getId()));
            if (content.featured()) {
                // En aperçu comme à la publication : une seule action mise en avant par année.
                for (int i = 0; i < entries.size(); i++) {
                    var e = entries.get(i);
                    if (!e.id().equals(previewed.getId())
                            && e.content().featured()
                            && e.content().schoolYear().equals(content.schoolYear())) {
                        entries.set(i, new Entry(e.content().withFeatured(false), e.position(), e.id()));
                    }
                }
            }
        }
        if (language == Language.AR) {
            entries.removeIf(e -> !e.content().arPublishable()); // SPEC 006.3, FR-006
        }
        entries.sort(Comparator.comparing((Entry e) -> -e.content().schoolYear())
                .thenComparing(e -> !e.content().featured())
                .thenComparingInt(Entry::position));

        Map<Integer, List<ActionsDisplay.Card>> years = new LinkedHashMap<>();
        for (var entry : entries) {
            years.computeIfAbsent(entry.content().schoolYear(), y -> new ArrayList<>())
                    .add(card(entry.id(), entry.content(), language));
        }
        var result = new ArrayList<ActionsDisplay.Year>();
        years.forEach((year, cards) -> result.add(new ActionsDisplay.Year(year, new SchoolYear(year).label(), cards)));
        return new ActionsDisplay(result, previewed != null);
    }

    private ActionsDisplay.Card card(UUID id, ActionContent content, Language language) {
        var results = new ArrayList<ActionsDisplay.Result>();
        for (var result : content.results()) {
            var label = result.label().forLocale(language);
            if (label != null && result.value() != null) {
                results.add(new ActionsDisplay.Result(result.value(), label));
            }
        }
        return new ActionsDisplay.Card(
                id,
                content.date(),
                content.place().forLocale(language),
                content.title().forLocale(language),
                content.description().forLocale(language),
                content.shortNote().forLocale(language),
                content.featured(),
                content.featured() ? featuredPhoto(content.photoId(), language) : photo(content.photoId(), language),
                results);
    }

    /** Même verrou que l'ordre : deux changements de la une d'une même année se suivent. */
    private void lockActions() {
        jdbc.sql("select id from action for update").query(UUID.class).list();
    }

    /**
     * Une version d'avant la SPEC 006.3 peut porter quatre chiffres : elle reste restaurable telle quelle, comme une
     * action en ligne à quatre chiffres reste affichée ; l'enregistrement suivant demande d'en retirer un.
     */
    private ActionContent validForRestore(ActionContent raw) {
        var all = raw.results();
        if (all.size() <= ActionValidation.RESULTS_MAX) {
            return validForSave(raw);
        }
        var checked = validForSave(raw.withResults(all.subList(0, ActionValidation.RESULTS_MAX)));
        return checked.withResults(all);
    }

    private ActionContent validForSave(ActionContent raw) {
        var normalization = ActionValidation.normalize(raw, clock);
        var errors = new ArrayList<>(normalization.errors());
        errors.addAll(verifyPhoto(normalization.content().photoId()));
        require(errors);
        return normalization.content();
    }

    /** L'image prête à afficher, ou {@code null} sans photo ou si le média a disparu (jamais d'image cassée). */
    private PublicImage photo(UUID photoId, Language language) {
        if (photoId == null || mediaApi.slotOf(photoId).isEmpty()) {
            return null;
        }
        return mediaApi.image(photoId, language);
    }

    /**
     * L'image « mise en avant » (16:9) d'une action mise en avant ; à défaut (photo sans grand format), l'image 3:2
     * (SPEC 003.1).
     */
    private PublicImage featuredPhoto(UUID photoId, Language language) {
        if (photoId == null || mediaApi.slotOf(photoId).isEmpty()) {
            return null;
        }
        return mediaApi.featuredImage(photoId, language).orElseGet(() -> mediaApi.image(photoId, language));
    }

    /** La photo choisie existe et est prévue pour une action (format 3:2). Le brouillon peut rester sans photo. */
    private List<FieldError> verifyPhoto(UUID photoId) {
        if (photoId == null) {
            return List.of();
        }
        var slot = mediaApi.slotOf(photoId);
        if (slot.isEmpty()) {
            return List.of(new FieldError(PHOTO_FIELD, "Photo inconnue"));
        }
        if (!PHOTO_SLOT.equals(slot.get())) {
            return List.of(new FieldError(PHOTO_FIELD, "Cette photo n'est pas prévue pour une action"));
        }
        return List.of();
    }

    /** Pour publier : une photo, avec sa description française (FR-003). */
    private List<FieldError> verifyPhotoForPublish(UUID photoId) {
        if (photoId == null) {
            return List.of(new FieldError(PHOTO_FIELD, ActionValidation.PHOTO_REQUIRED));
        }
        if (mediaApi.slotOf(photoId).isEmpty()) {
            return List.of(); // déjà signalée par verifyPhoto
        }
        if (!mediaApi.withoutFrDescription(List.of(photoId)).isEmpty()) {
            return List.of(new FieldError(PHOTO_FIELD, "Description française de la photo manquante"));
        }
        return List.of();
    }

    private Action readForUpdate(UUID id, int version) {
        var action = read(id);
        if (action.getVersion() != version) {
            throw conflict(id);
        }
        return action;
    }

    private Action save(Action action) {
        try {
            return actions.saveAndFlush(action);
        } catch (OptimisticLockingFailureException e) {
            throw conflict(action.getId()); // deux enregistrements simultanés : le second est refusé (FR-006)
        }
    }

    /** 409 avec l'auteur et l'heure de la dernière modification, relus <b>en base</b> (l'entité peut être périmée). */
    private ApiError conflict(UUID id) {
        var line = jdbc.sql("select updated_by, updated_at from action where id = :id")
                .param("id", id)
                .query((rs, n) -> new Object[] {rs.getObject("updated_by", UUID.class), rs.getTimestamp("updated_at")})
                .optional();
        if (line.isEmpty()) {
            return notFound();
        }
        var author = (UUID) line.get()[0];
        var name = author == null ? null : names.names(List.of(author)).get(author);
        var when = line.get()[1] == null
                ? null
                : ((java.sql.Timestamp) line.get()[1]).toInstant().toString();
        return new ApiError(HttpStatus.CONFLICT, "Conflit de version", MESSAGE_CONFLICT)
                .with("updatedBy", name)
                .with("updatedAt", when);
    }

    private static ApiError notFound() {
        return new ApiError(
                HttpStatus.NOT_FOUND, "Action introuvable", "Cette action n'existe pas ou a été supprimée.");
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

    /** Instant tronqué à la microseconde, précision de la base : la réponse reflète ce qui sera relu. */
    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    private void trace(UUID actor, String action, Action content, String what, List<ActivityChange> changes) {
        var title = titleOf(content.workingVersion().title());
        events.publishEvent(new ActivityPerformed(
                        actor, action, TYPE, content.getId().toString(), "Action « " + title + " » : " + what, now())
                .withDetail(title)
                .withChanges(changes));
    }

    /** Champs modifiés, d'après l'historique (SPEC 006.2) ; textes longs, photo et résultats sans leur contenu. */
    private static List<ActivityChange> changes(ActionContent before, ActionContent now) {
        var changes = new java.util.LinkedHashSet<ActivityChange>();
        for (var change : RevisionChanges.between(before, now)) {
            changes.add(
                    switch (change.field()) {
                        case "date" ->
                            ActivityChange.of(
                                    "date", ActivityChange.day(before.date()), ActivityChange.day(now.date()));
                        case "schoolYear" ->
                            ActivityChange.of(
                                    "année scolaire", yearLabel(before.schoolYear()), yearLabel(now.schoolYear()));
                        case "featured" ->
                            ActivityChange.of(
                                    "mise en avant",
                                    ActivityChange.yesNo(before.featured()),
                                    ActivityChange.yesNo(now.featured()));
                        case "title" ->
                            ActivityChange.of(fieldLabel(change), in(change, before.title()), in(change, now.title()));
                        case "place" ->
                            ActivityChange.of(fieldLabel(change), in(change, before.place()), in(change, now.place()));
                        default -> ActivityChange.masked(fieldLabel(change));
                    });
        }
        return List.copyOf(changes);
    }

    private static String in(RevisionChanges.Change change, BilingualText text) {
        if (text == null) {
            return null;
        }
        return "ar".equals(change.language()) ? text.ar() : text.fr();
    }

    private static String yearLabel(Integer year) {
        return year == null ? null : new SchoolYear(year).label();
    }

    private static String fieldLabel(RevisionChanges.Change change) {
        var label = switch (change.field()) {
            case "photo" -> "photo";
            case "results" -> "chiffres";
            case "place" -> "lieu";
            case "title" -> "titre";
            case "description" -> "description";
            case "shortNote" -> "mention courte";
            default -> throw new IllegalStateException("Champ sans libellé : " + change.field());
        };
        if (change.language() == null) {
            return label;
        }
        return label + ("ar".equals(change.language()) ? " (arabe)" : " (français)");
    }

    private static String titleOf(BilingualText title) {
        return title.fr() == null ? "sans titre" : title.fr();
    }
}
