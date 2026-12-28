package mr.cjd.site.team.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.Language;
import mr.cjd.site.media.api.MediaApi;
import mr.cjd.site.media.api.PublicImage;
import mr.cjd.site.members.api.MemberDirectory;
import mr.cjd.site.team.api.PartnerFundings;
import mr.cjd.site.team.api.TeamApi;
import mr.cjd.site.team.infra.AudienceRepository;
import mr.cjd.site.team.infra.BoardMemberRepository;
import mr.cjd.site.team.infra.PartnerRepository;
import mr.cjd.site.team.infra.TeamCache;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Bureau, partenaires et publics « Devenir partenaire » (SPEC 007). Tout changement est publié immédiatement (FR-002) :
 * le cache public est vidé après validation et l'action est journalisée.
 */
@Service
public class TeamService implements TeamApi {

    static final String MEMBER_TYPE = "BOARD_MEMBER";
    static final String PARTNER_TYPE = "PARTNER";
    static final String AUDIENCE_TYPE = "AUDIENCE";
    static final String PORTRAIT_SLOT = "PORTRAIT";
    static final String LOGO_SLOT = "PARTNER_LOGO";

    /** Saisie d'un membre, déjà nettoyée par {@link #cleanMember}. */
    public record MemberInput(String name, String roleFr, String roleAr, UUID portraitId, String termYears) {}

    public record VersionedId(UUID id, int version) {}

    /** Changement demandé du lien au registre (SPEC 007.1) ; {@code memberId} nul retire le lien. */
    public record RegistryLinkChange(UUID memberId) {}

    public record PartnerInput(String name, UUID logoId, String link, boolean visible) {}

    public record AudienceInput(String titleFr, String titleAr, String textFr, String textAr) {}

    private final BoardMemberRepository members;
    private final PartnerRepository partners;
    private final AudienceRepository audiences;
    private final TeamCache cache;
    private final MediaApi mediaApi;
    private final UserNames names;
    private final JdbcClient jdbc;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final List<PartnerFundings> fundings;
    private final MemberDirectory registry;

    TeamService(
            BoardMemberRepository members,
            PartnerRepository partners,
            AudienceRepository audiences,
            TeamCache cache,
            MediaApi mediaApi,
            UserNames names,
            JdbcClient jdbc,
            ApplicationEventPublisher events,
            Clock clock,
            List<PartnerFundings> fundings,
            MemberDirectory registry) {
        this.registry = registry;
        this.fundings = fundings;
        this.members = members;
        this.partners = partners;
        this.audiences = audiences;
        this.cache = cache;
        this.mediaApi = mediaApi;
        this.names = names;
        this.jdbc = jdbc;
        this.events = events;
        this.clock = clock;
    }

    // ---------- Membres du bureau ----------

    @Transactional(readOnly = true)
    public List<BoardMember> members(BoardMember.Status status) {
        return members.findByStatusOrderByPositionAsc(status);
    }

    @Transactional(readOnly = true)
    public BoardMember member(UUID id) {
        return members.findById(id).orElseThrow(() -> notFound("Membre introuvable"));
    }

    /** Fiche du registre liée au membre ; à ne montrer qu'à un administrateur (SPEC 007.1, FR-006). */
    @Transactional(readOnly = true)
    public Optional<MemberDirectory.MemberSummary> registryMember(BoardMember member) {
        return Optional.ofNullable(member.getRegistryMemberId()).flatMap(registry::find);
    }

    /**
     * {@code link} nul : aucun lien au registre ; {@code status} nul : actif. Un membre créé « ancien » n'est jamais
     * publié, même un instant (SPEC 033).
     */
    @Transactional
    public BoardMember createMember(
            String name,
            String roleFr,
            String roleAr,
            UUID portraitId,
            String termYears,
            RegistryLinkChange link,
            BoardMember.Status status,
            UUID actor) {
        var input = cleanMember(name, roleFr, roleAr, portraitId, termYears, link, null);
        var initialStatus = status == null ? BoardMember.Status.ACTIVE : status;
        var member = BoardMember.create(
                input.name(),
                input.roleFr(),
                input.roleAr(),
                input.portraitId(),
                members.maxPosition(initialStatus) + 1,
                actor,
                now());
        member.changeStatus(initialStatus, member.getPosition(), actor, now());
        member.recordTermYears(input.termYears());
        if (link != null) {
            member.linkRegistryMember(link.memberId());
        }
        var saved = members.saveAndFlush(member);
        changed(
                actor,
                "board-member.created",
                MEMBER_TYPE,
                saved.getId(),
                "Membre « " + saved.getName() + " » : ajouté",
                saved.getRoleFr() == null ? saved.getName() : saved.getName() + " · " + saved.getRoleFr(),
                List.of());
        registryLinkLogged(saved, null, actor);
        return saved;
    }

    /** {@code status}, {@code link} et {@code termYears} nuls : inchangés (SPEC 007.1 et 033). */
    @Transactional
    public BoardMember editMember(
            UUID id,
            int version,
            String name,
            String roleFr,
            String roleAr,
            UUID portraitId,
            String termYears,
            BoardMember.Status status,
            RegistryLinkChange link,
            UUID actor) {
        var member = member(id);
        checkVersion(member.getVersion(), version, "board_member", id);
        var input = cleanMember(name, roleFr, roleAr, portraitId, termYears, link, member.getRegistryMemberId());
        var years = termYears == null ? member.getTermYears() : input.termYears();
        var changes = ActivityChange.collect()
                .value("nom", member.getName(), input.name())
                .value("fonction", member.getRoleFr(), input.roleFr())
                .value("fonction en arabe", member.getRoleAr(), input.roleAr())
                .value("années au bureau", member.getTermYears(), years)
                .masked("portrait", member.getPortraitId(), input.portraitId())
                .list();
        member.edit(input.name(), input.roleFr(), input.roleAr(), input.portraitId(), actor, now());
        member.recordTermYears(years);
        var previousLink = member.getRegistryMemberId();
        if (link != null) {
            member.linkRegistryMember(link.memberId());
        }
        var previousStatus = member.getStatus();
        boolean statusChanged = status != null && status != member.getStatus();
        if (statusChanged) {
            member.changeStatus(status, members.maxPosition(status) + 1, actor, now());
        }
        var saved = flush(() -> members.saveAndFlush(member), "board_member", id);
        changed(
                actor,
                "board-member.edited",
                MEMBER_TYPE,
                id,
                "Membre « " + saved.getName() + " » : modifié",
                saved.getName(),
                changes);
        registryLinkLogged(saved, previousLink, actor);
        if (statusChanged) {
            statusLogged(saved, previousStatus, actor);
        }
        return saved;
    }

    /** Archive (« Ancien ») ou réactive (« Actif », dernière place) un membre (FR-007). */
    @Transactional
    public BoardMember changeMemberStatus(UUID id, int version, BoardMember.Status status, UUID actor) {
        var member = member(id);
        checkVersion(member.getVersion(), version, "board_member", id);
        if (member.getStatus() == status) {
            return member;
        }
        var previous = member.getStatus();
        member.changeStatus(status, members.maxPosition(status) + 1, actor, now());
        var saved = flush(() -> members.saveAndFlush(member), "board_member", id);
        statusLogged(saved, previous, actor);
        return saved;
    }

    /**
     * Passe plusieurs membres à un statut (SPEC 033) : tout ou rien. {@code order}, facultatif, est l'ordre complet des
     * actifs après le changement (annulation d'un passage en « Ancien »).
     */
    @Transactional
    public void changeMembersStatus(List<VersionedId> items, BoardMember.Status status, List<UUID> order, UUID actor) {
        jdbc.sql("select id from board_member for update").query(UUID.class).list();
        for (var item : items) {
            changeMemberStatus(item.id(), item.version(), status, actor);
        }
        if (order != null) {
            reorderMembers(order, actor);
        }
    }

    /** Le journal dit que le lien change, jamais vers quelle fiche : le registre est réservé (SPEC 007.1, FR-006). */
    private void registryLinkLogged(BoardMember member, UUID previous, UUID actor) {
        var current = member.getRegistryMemberId();
        if (Objects.equals(previous, current)) {
            return;
        }
        changed(
                actor,
                "board-member.registry-link",
                MEMBER_TYPE,
                member.getId(),
                "Membre « " + member.getName() + " » : "
                        + (current == null ? "lien au registre retiré" : "relié à une fiche du registre"),
                member.getName(),
                List.of(
                        previous != null && current != null
                                ? ActivityChange.masked("fiche du registre")
                                : ActivityChange.of(
                                        "relié au registre",
                                        ActivityChange.yesNo(previous != null),
                                        ActivityChange.yesNo(current != null))));
    }

    private void statusLogged(BoardMember member, BoardMember.Status previous, UUID actor) {
        changed(
                actor,
                "board-member.status",
                MEMBER_TYPE,
                member.getId(),
                "Membre « " + member.getName() + " » : "
                        + (member.getStatus() == BoardMember.Status.FORMER ? "passé en ancien" : "remis actif"),
                member.getName(),
                List.of(ActivityChange.of(null, statusLabel(previous), statusLabel(member.getStatus()))));
    }

    @Transactional
    public void deleteMember(UUID id, UUID actor) {
        var member = member(id);
        members.delete(member);
        members.flush();
        changed(
                actor,
                "board-member.deleted",
                MEMBER_TYPE,
                id,
                "Membre « " + member.getName() + " » : supprimé",
                member.getName(),
                List.of());
    }

    /** Ordre complet des membres actifs ; refusé si la liste a changé ailleurs (R-06). */
    @Transactional
    public void reorderMembers(List<UUID> ids, UUID actor) {
        jdbc.sql("select id from board_member for update").query(UUID.class).list();
        var active = members.findByStatusOrderByPositionAsc(BoardMember.Status.ACTIVE);
        requireSameSet(active.stream().map(BoardMember::getId).toList(), ids);
        for (int i = 0; i < ids.size(); i++) {
            int position = i;
            active.stream()
                    .filter(m -> m.getId().equals(ids.get(position)))
                    .findFirst()
                    .orElseThrow()
                    .moveTo(position);
        }
        members.flush();
        changed(
                actor,
                "board-member.reordered",
                MEMBER_TYPE,
                null,
                "Bureau : ordre modifié",
                "Ordre d'affichage",
                List.of());
    }

    // ---------- Partenaires ----------

    @Transactional(readOnly = true)
    public List<Partner> partners() {
        return partners.findAllByOrderByPositionAsc();
    }

    @Transactional(readOnly = true)
    public Partner partner(UUID id) {
        return partners.findById(id).orElseThrow(() -> notFound("Partenaire introuvable"));
    }

    /** Intitulés des subventions rattachées au partenaire (SPEC 007.2). */
    @Transactional(readOnly = true)
    public List<String> grantTitles(UUID partnerId) {
        return fundings.stream().flatMap(f -> f.grantTitles(partnerId).stream()).toList();
    }

    @Transactional
    public Partner createPartner(String name, UUID logoId, String link, boolean visible, UUID actor) {
        var input = cleanPartner(name, logoId, link, visible);
        var partner = Partner.create(
                input.name(), input.logoId(), input.link(), input.visible(), partners.maxPosition() + 1, actor, now());
        var saved = partners.saveAndFlush(partner);
        changed(
                actor,
                "partner.created",
                PARTNER_TYPE,
                saved.getId(),
                "Partenaire « " + saved.getName() + " » : ajouté",
                saved.getName(),
                List.of());
        return saved;
    }

    @Transactional
    public Partner editPartner(
            UUID id, int version, String name, UUID logoId, String link, boolean visible, UUID actor) {
        var partner = partner(id);
        checkVersion(partner.getVersion(), version, "partner", id);
        var input = cleanPartner(name, logoId, link, visible);
        var changes = ActivityChange.collect()
                .value("nom", partner.getName(), input.name())
                .value("lien", partner.getLink(), input.link())
                .value(
                        "visible sur le site",
                        ActivityChange.yesNo(partner.isVisible()),
                        ActivityChange.yesNo(input.visible()))
                .masked("logo", partner.getLogoId(), input.logoId())
                .list();
        partner.edit(input.name(), input.logoId(), input.link(), input.visible(), actor, now());
        var saved = flush(() -> partners.saveAndFlush(partner), "partner", id);
        changed(
                actor,
                "partner.edited",
                PARTNER_TYPE,
                id,
                "Partenaire « " + saved.getName() + " » : modifié",
                saved.getName(),
                changes);
        return saved;
    }

    @Transactional
    public void deletePartner(UUID id, UUID actor) {
        var partner = partner(id);
        partners.delete(partner);
        partners.flush();
        changed(
                actor,
                "partner.deleted",
                PARTNER_TYPE,
                id,
                "Partenaire « " + partner.getName() + " » : supprimé",
                partner.getName(),
                List.of());
    }

    @Transactional
    public void reorderPartners(List<UUID> ids, UUID actor) {
        jdbc.sql("select id from partner for update").query(UUID.class).list();
        var all = partners.findAllByOrderByPositionAsc();
        requireSameSet(all.stream().map(Partner::getId).toList(), ids);
        for (int i = 0; i < ids.size(); i++) {
            int position = i;
            all.stream()
                    .filter(p -> p.getId().equals(ids.get(position)))
                    .findFirst()
                    .orElseThrow()
                    .moveTo(position);
        }
        partners.flush();
        changed(
                actor,
                "partner.reordered",
                PARTNER_TYPE,
                null,
                "Partenaires : ordre modifié",
                "Ordre d'affichage",
                List.of());
    }

    // ---------- Publics « Devenir partenaire » ----------

    @Transactional(readOnly = true)
    public List<Audience> audiences() {
        return audiences.findAllByOrderByPositionAsc();
    }

    @Transactional
    public Audience editAudience(String key, int version, AudienceInput raw, UUID actor) {
        var audience = audiences.findById(key).orElseThrow(() -> notFound("Public introuvable"));
        checkVersion(audience.getVersion(), version, "audience", key);
        var errors = new TeamValidation.Errors();
        var titleFr = TeamValidation.text("title.fr", raw.titleFr(), TeamValidation.TITLE_MAX, errors);
        var titleAr = TeamValidation.text("title.ar", raw.titleAr(), TeamValidation.TITLE_MAX, errors);
        var textFr = TeamValidation.text("text.fr", raw.textFr(), TeamValidation.TEXT_MAX, errors);
        var textAr = TeamValidation.text("text.ar", raw.textAr(), TeamValidation.TEXT_MAX, errors);
        errors.raise();
        var changes = ActivityChange.collect()
                .value("titre (français)", audience.getTitleFr(), titleFr)
                .value("titre (arabe)", audience.getTitleAr(), titleAr)
                .masked("texte (français)", audience.getTextFr(), textFr)
                .masked("texte (arabe)", audience.getTextAr(), textAr)
                .list();
        audience.edit(titleFr, titleAr, textFr, textAr, actor, now());
        var saved = flush(() -> audiences.saveAndFlush(audience), "audience", key);
        events.publishEvent(new TeamChanged());
        events.publishEvent(new ActivityPerformed(
                        actor, "audience.edited", AUDIENCE_TYPE, key, "Public « " + key + " » : texte modifié", now())
                .withDetail(saved.getTitleFr() == null ? "Public sans titre" : saved.getTitleFr())
                .withChanges(changes));
        return saved;
    }

    /** Ordre des quatre publics (SPEC 033) : la liste doit les nommer tous, une fois chacun. */
    @Transactional
    public void reorderAudiences(List<String> keys, UUID actor) {
        jdbc.sql("select key from audience for update").query(String.class).list();
        var all = audiences.findAllByOrderByPositionAsc();
        var byKey = all.stream().collect(Collectors.toMap(Audience::getKey, Function.identity()));
        if (keys.size() != all.size() || !new HashSet<>(keys).equals(byKey.keySet())) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Saisie invalide",
                    "Indiquez les quatre publics, une fois chacun.");
        }
        for (int i = 0; i < keys.size(); i++) {
            byKey.get(keys.get(i)).moveTo(i);
        }
        audiences.flush();
        changed(
                actor,
                "audience.reordered",
                AUDIENCE_TYPE,
                null,
                "Publics : ordre modifié",
                "Ordre d'affichage",
                List.of());
    }

    // ---------- Affichage public ----------

    @Override
    @Transactional(readOnly = true)
    public List<TeamApi.MemberView> team(Language language) {
        return cache.read(
                "team-" + language.code(),
                () -> members.findByStatusOrderByPositionAsc(BoardMember.Status.ACTIVE).stream()
                        .map(m -> new TeamApi.MemberView(
                                m.getId(),
                                m.getName(),
                                language == Language.AR ? m.getRoleAr() : m.getRoleFr(),
                                image(m.getPortraitId(), language)))
                        .toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<TeamApi.PartnerView> visiblePartners() {
        return cache.read(
                "partners",
                () -> partners.findByVisibleTrueOrderByPositionAsc().stream()
                        .map(p -> new TeamApi.PartnerView(
                                p.getId(), p.getName(), image(p.getLogoId(), Language.FR), p.getLink()))
                        .toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> partnerNames(Collection<UUID> ids) {
        return partners.findAllById(ids).stream().collect(Collectors.toMap(Partner::getId, Partner::getName));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<byte[]> partnerLogo(UUID id) {
        return partners.findById(id).map(Partner::getLogoId).flatMap(mediaApi::printImage);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TeamApi.AudienceView> audiences(Language language) {
        return cache.read(
                "audiences-" + language.code(),
                () -> audiences.findAllByOrderByPositionAsc().stream()
                        .map(a -> new TeamApi.AudienceView(
                                a.getKey(),
                                language == Language.AR ? a.getTitleAr() : a.getTitleFr(),
                                language == Language.AR ? a.getTextAr() : a.getTextFr()))
                        .toList());
    }

    // ---------- Utilitaires ----------

    /** Nom du dernier auteur d'une modification, pour l'écran (jamais l'adresse e-mail). */
    public String authorName(UUID id) {
        return id == null ? null : names.names(List.of(id)).get(id);
    }

    public PublicImage thumbnail(UUID mediaId) {
        return image(mediaId, Language.FR);
    }

    private MemberInput cleanMember(
            String name,
            String roleFr,
            String roleAr,
            UUID portraitId,
            String termYears,
            RegistryLinkChange link,
            UUID currentLink) {
        var errors = new TeamValidation.Errors();
        var cleanName =
                TeamValidation.required("name", name, TeamValidation.NAME_MAX, TeamValidation.NAME_REQUIRED, errors);
        var cleanRoleFr = TeamValidation.text("role.fr", roleFr, TeamValidation.ROLE_MAX, errors);
        var cleanRoleAr = TeamValidation.text("role.ar", roleAr, TeamValidation.ROLE_MAX, errors);
        var cleanYears = TeamValidation.text("termYears", termYears, TeamValidation.TERM_YEARS_MAX, errors);
        errors.addAll(verifyMedia(
                "portraitId", portraitId, PORTRAIT_SLOT, "Portrait inconnu", "Ce média n'est pas un portrait"));
        if (link != null
                && link.memberId() != null
                && !link.memberId().equals(currentLink)
                && registry.lockIdentified(link.memberId()).isEmpty()) {
            errors.add("registryLink", TeamValidation.REGISTRY_MEMBER_UNKNOWN);
        }
        errors.raise();
        return new MemberInput(cleanName, cleanRoleFr, cleanRoleAr, portraitId, cleanYears);
    }

    private PartnerInput cleanPartner(String name, UUID logoId, String link, boolean visible) {
        var errors = new TeamValidation.Errors();
        var cleanName =
                TeamValidation.required("name", name, TeamValidation.NAME_MAX, TeamValidation.NAME_REQUIRED, errors);
        var cleanLink = TeamValidation.link("link", link, errors);
        if (logoId == null) {
            errors.add("logoId", TeamValidation.LOGO_REQUIRED);
        } else {
            errors.addAll(verifyMedia(
                    "logoId", logoId, LOGO_SLOT, "Logo inconnu", "Ce média n'est pas un logo de partenaire"));
        }
        errors.raise();
        return new PartnerInput(cleanName, logoId, cleanLink, visible);
    }

    private List<FieldError> verifyMedia(String field, UUID mediaId, String slot, String unknown, String wrong) {
        if (mediaId == null) {
            return List.of();
        }
        var actual = mediaApi.slotOf(mediaId);
        if (actual.isEmpty()) {
            return List.of(new FieldError(field, unknown));
        }
        return slot.equals(actual.get()) ? List.of() : List.of(new FieldError(field, wrong));
    }

    /** L'image prête à afficher, ou {@code null} sans média ou s'il a disparu (jamais d'image cassée). */
    private PublicImage image(UUID mediaId, Language language) {
        if (mediaId == null || mediaApi.slotOf(mediaId).isEmpty()) {
            return null;
        }
        return mediaApi.image(mediaId, language);
    }

    private void changed(
            UUID actor,
            String action,
            String type,
            UUID id,
            String label,
            String detail,
            List<ActivityChange> changes) {
        events.publishEvent(new TeamChanged());
        events.publishEvent(new ActivityPerformed(actor, action, type, id == null ? "-" : id.toString(), label, now())
                .withDetail(detail)
                .withChanges(changes));
    }

    private static String statusLabel(BoardMember.Status status) {
        return status == BoardMember.Status.FORMER ? "ancien" : "actif";
    }

    private static void requireSameSet(List<UUID> expected, List<UUID> ids) {
        if (ids.size() != expected.size() || !new HashSet<>(expected).equals(new HashSet<>(ids))) {
            throw new ApiError(HttpStatus.CONFLICT, "Liste périmée", "La liste a changé. Rechargez la page.");
        }
    }

    private void checkVersion(int actual, int expected, String table, Object id) {
        if (actual != expected) {
            throw conflict(table, id);
        }
    }

    private <T> T flush(java.util.function.Supplier<T> save, String table, Object id) {
        try {
            return save.get();
        } catch (OptimisticLockingFailureException e) {
            throw conflict(table, id);
        }
    }

    /** 409 avec l'auteur et l'heure de la dernière modification, relus <b>en base</b> (l'entité peut être périmée). */
    private ApiError conflict(String table, Object id) {
        var column = table.equals("audience") ? "key" : "id";
        var param = table.equals("audience") ? id : (Object) id;
        var line = jdbc.sql("select updated_by, updated_at from " + table + " where " + column + " = :id")
                .param("id", param)
                .query((rs, n) -> new Object[] {rs.getObject("updated_by", UUID.class), rs.getTimestamp("updated_at")})
                .optional();
        if (line.isEmpty()) {
            return notFound("Élément introuvable");
        }
        var author = (UUID) line.get()[0];
        var name = author == null ? null : names.names(List.of(author)).get(author);
        var when = line.get()[1] == null
                ? null
                : ((java.sql.Timestamp) line.get()[1]).toInstant().toString();
        return new ApiError(
                        HttpStatus.CONFLICT,
                        "Conflit de version",
                        "Un autre utilisateur a modifié cet élément. Rechargez-le.")
                .with("updatedBy", name)
                .with("updatedAt", when);
    }

    private static ApiError notFound(String title) {
        return new ApiError(HttpStatus.NOT_FOUND, title, "Cet élément n'existe pas ou a été supprimé.");
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }
}
