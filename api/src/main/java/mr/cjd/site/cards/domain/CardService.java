package mr.cjd.site.cards.domain;

import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.cards.infra.MembershipCardRepository;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.CsvWriter;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.members.api.MemberDirectory;
import mr.cjd.site.members.api.MemberDirectory.Eligibility;
import mr.cjd.site.members.api.MemberDirectory.MemberSummary;
import mr.cjd.site.settings.api.PublicValue;
import mr.cjd.site.settings.api.SettingsApi;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Émission et lecture des cartes (US1, FR-001 à FR-004). Le code de vérification n'entre jamais dans le journal
 * d'activité.
 */
@Service
public class CardService {

    static final int CODE_ATTEMPTS = 3;
    /** « Annuler » est proposé 8 secondes ; la marge couvre le réseau, comme en caisse (SPEC 011.3). */
    static final Duration UNDO_WINDOW = Duration.ofSeconds(13);

    public static final String CONTENT_TYPE = "membership_card";

    private final MembershipCardRepository cards;
    private final MemberDirectory members;
    private final SettingsApi settings;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final UserNames users;
    private final String siteUrl;

    CardService(
            MembershipCardRepository cards,
            MemberDirectory members,
            SettingsApi settings,
            ApplicationEventPublisher events,
            Clock clock,
            UserNames users,
            @Value("${cjd.site-url}") String siteUrl) {
        this.cards = cards;
        this.members = members;
        this.settings = settings;
        this.events = events;
        this.clock = clock;
        this.users = users;
        this.siteUrl = siteUrl.replaceAll("/+$", "");
    }

    /** Panneau « Carte d'un membre ». */
    public record MemberCard(
            MemberSummary member,
            Eligibility eligibility,
            MembershipCard activeCard,
            boolean dueAlert,
            List<MembershipCard> history) {}

    /** Carte de la liste, avec l'alerte « carte active, cotisation en retard » (FR-004). */
    public record Listed(MembershipCard card, String categoryLabel, boolean dueAlert) {}

    /** FR-002 : génère la carte de l'exercice en cours d'un membre actif à jour ou exonéré. */
    @Transactional
    public MembershipCard generate(UUID memberId, UUID author) {
        var member = member(memberId);
        var eligibility = members.eligibility(memberId);
        if (cards.findByMemberIdAndFiscalYearAndStatus(memberId, eligibility.fiscalYear(), CardStatus.ACTIVE)
                .isPresent()) {
            throw new ApiError(
                    HttpStatus.CONFLICT,
                    "Carte déjà émise",
                    "Ce membre a déjà une carte active pour l'exercice. Réémettez-la si elle est perdue ou erronée.");
        }
        requireEligible(eligibility);
        var card = issue(MembershipCard.newId(clock.instant()), member, eligibility.fiscalYear(), author);
        trace(
                author,
                "card.issued",
                card,
                "Carte émise : " + card.memberNumberLabel() + " · " + card.fiscalYearLabel(),
                card.fiscalYearLabel());
        return card;
    }

    /** FR-008 : remplace une carte active de l'exercice en cours par une nouvelle (nouveau code, même numéro). */
    @Transactional
    public MembershipCard reissue(UUID cardId, UUID author) {
        var old = find(cardId);
        int current = members.currentFiscalYear();
        if (old.getStatus() != CardStatus.ACTIVE || old.getFiscalYear() != current) {
            throw new ApiError(
                    HttpStatus.CONFLICT,
                    "Réémission impossible",
                    "Seule une carte active de l'exercice en cours peut être réémise.");
        }
        var member = member(old.getMemberId());
        requireEligible(members.eligibility(old.getMemberId()));
        var now = clock.instant();
        // « Une carte active par membre et par exercice » impose de remplacer avant d'émettre ; le lien vers la
        // nouvelle carte est vérifié à la validation (V021_1).
        var newId = MembershipCard.newId(now);
        old.replaceBy(newId, author, now);
        cards.saveAndFlush(old);
        var card = issue(newId, member, current, author);
        trace(
                author,
                "card.reissued",
                card,
                "Carte réémise : " + card.memberNumberLabel() + " · " + card.fiscalYearLabel(),
                card.fiscalYearLabel());
        return card;
    }

    /** FR-008 : révocation définitive, motif obligatoire (ADMIN). */
    @Transactional
    public MembershipCard revoke(UUID cardId, RevocationReason reason, String note, UUID author) {
        var card = find(cardId);
        card.revoke(reason, note, author, clock.instant());
        trace(
                author,
                "card.revoked",
                card,
                "Carte révoquée : " + card.memberNumberLabel() + " · " + (reason == null ? "" : reason.label()),
                motive(reason));
        return card;
    }

    /**
     * SPEC 021.1, FR-007 : « Annuler » après une génération. Par son auteur, dans le délai, tant que la carte n'a pas
     * été vérifiée ; une réémission (ou la carte émise après une révocation) ne s'annule pas. Le numéro de membre
     * reste attribué.
     */
    @Transactional
    public void cancelGeneration(UUID cardId, UUID author) {
        var card = find(cardId);
        var ofYear = cards.findByMemberIdOrderByIssuedAtDesc(card.getMemberId()).stream()
                .filter(c ->
                        c.getFiscalYear() == card.getFiscalYear() && !c.getId().equals(cardId))
                .toList();
        String refusal = null;
        if (card.getStatus() != CardStatus.ACTIVE) {
            refusal = "Cette carte n'est plus active.";
        } else if (!card.getIssuedBy().equals(author)) {
            refusal = "Seule la personne qui a généré la carte peut l'annuler.";
        } else if (clock.instant().isAfter(card.getIssuedAt().plus(UNDO_WINDOW))) {
            refusal = "Le délai d'annulation est passé.";
        } else if (card.getVerificationCount() > 0) {
            refusal = "La carte a déjà été vérifiée par un scan.";
        } else if (ofYear.stream().anyMatch(c -> c.getStatus() != CardStatus.ACTIVE)) {
            refusal = "Une réémission ne s'annule pas.";
        }
        if (refusal != null) {
            throw new ApiError(HttpStatus.CONFLICT, "Annulation impossible", refusal);
        }
        if (cards.deleteIfNeverVerified(cardId) == 0) {
            throw new ApiError(
                    HttpStatus.CONFLICT,
                    "Annulation impossible",
                    "La carte a changé entre-temps ou a déjà été vérifiée.");
        }
        trace(
                author,
                "card.issue.undone",
                card,
                "Génération de carte annulée : " + card.memberNumberLabel() + " · " + card.fiscalYearLabel(),
                card.fiscalYearLabel());
    }

    /** Noms des auteurs de révocation affichés au backoffice (FR-005). */
    @Transactional(readOnly = true)
    public Map<UUID, String> revokerNames(List<MembershipCard> history) {
        var ids = history.stream()
                .filter(c -> c.getStatus() == CardStatus.REVOKED && c.getRevokedBy() != null)
                .map(MembershipCard::getRevokedBy)
                .collect(Collectors.toSet());
        return ids.isEmpty() ? Map.of() : users.names(ids);
    }

    /** Révocation automatique quand le membre devient « Ancien » (FR-010). */
    @Transactional
    public void revokeAllActive(UUID memberId, UUID author) {
        var now = clock.instant();
        for (var card : cards.findByMemberIdAndStatus(memberId, CardStatus.ACTIVE)) {
            card.revoke(RevocationReason.LEFT_CLUB, author, now);
            trace(
                    author,
                    "card.revoked",
                    card,
                    "Carte révoquée : " + card.memberNumberLabel() + " · membre ancien",
                    motive(RevocationReason.LEFT_CLUB));
        }
    }

    /** Membre anonymisé : le nom imprimé de toutes ses cartes est remplacé (historique compris). */
    @Transactional
    public void anonymizeHolder(UUID memberId, String anonymizedName) {
        cards.renameHolder(memberId, anonymizedName);
    }

    @Transactional(readOnly = true)
    public MemberCard memberCard(UUID memberId) {
        var member = member(memberId);
        var eligibility = members.eligibility(memberId);
        var history = cards.findByMemberIdOrderByIssuedAtDesc(memberId);
        var active = history.stream()
                .filter(c -> c.getStatus() == CardStatus.ACTIVE && c.getFiscalYear() == eligibility.fiscalYear())
                .findFirst()
                .orElse(null);
        boolean alert = active != null && isLate(eligibility.dueStatus());
        return new MemberCard(member, eligibility, active, alert, history);
    }

    @Transactional(readOnly = true)
    public List<Listed> list(Integer fiscalYear, PublicStatus status) {
        int year = fiscalYear == null ? members.currentFiscalYear() : fiscalYear;
        var now = clock.instant();
        Map<UUID, String> dues = year == members.currentFiscalYear() ? members.currentDueStatuses() : Map.of();
        return cards.findByFiscalYearOrderByPrintedNameAsc(year).stream()
                .filter(c -> status == null || listStatus(c, now) == status)
                .map(c -> new Listed(
                        c,
                        categoryLabel(c.getCategory()),
                        c.getStatus() == CardStatus.ACTIVE && !c.isExpired(now) && isLate(dues.get(c.getMemberId()))))
                .toList();
    }

    /**
     * Export CSV de la liste des cartes (SPEC 036) : les membres actifs affichés à l'écran (la sélection, sinon le
     * résultat filtré), dans leur ordre, et l'état de leur carte pour l'exercice en cours ; {@code ids} absent : tous.
     * Inscrit au journal.
     */
    @Transactional
    public byte[] export(List<UUID> ids, UUID author) {
        int year = members.currentFiscalYear();
        var dues = members.currentDueStatuses();
        Map<UUID, List<MembershipCard>> byMember = cards.findByFiscalYearOrderByPrintedNameAsc(year).stream()
                .collect(Collectors.groupingBy(MembershipCard::getMemberId));
        var active = members.identified().stream()
                .filter(MemberDirectory.MemberSummary::active)
                .toList();
        if (ids != null) {
            var byId = active.stream().collect(Collectors.toMap(MemberDirectory.MemberSummary::id, m -> m));
            active = ids.stream().map(byId::get).filter(Objects::nonNull).toList();
        }
        var csv = new CsvWriter().line(List.of("Membre", "N°", "Catégorie", "Cotisation", "Carte"));
        for (var member : active) {
            var due = dues.get(member.id());
            var current = ListState.of(byMember.getOrDefault(member.id(), List.of()), due);
            var number = MemberNumbers.format(member.memberNumber());
            csv.line(List.of(
                    member.name(),
                    number == null ? "" : number,
                    categoryLabel(member.category()),
                    dueLabel(due),
                    current.label()));
        }
        int count = active.size();
        var label = year + "-" + (year + 1);
        events.publishEvent(new ActivityPerformed(
                        author,
                        "card.export",
                        "CARD_EXPORT",
                        String.valueOf(year),
                        "Export CSV des cartes " + label + " : " + count + " membre(s)",
                        clock.instant())
                .withDetail("Exercice " + label + " · " + count + (count > 1 ? " membres" : " membre")));
        return csv.bytes();
    }

    /** État de la carte d'un membre actif, tel que la liste de l'écran l'affiche. */
    private enum ListState {
        ACTIVE("Active"),
        TO_GENERATE("À générer"),
        BLOCKED("Bloquée"),
        REVOKED("Révoquée");

        private final String label;

        ListState(String label) {
            this.label = label;
        }

        String label() {
            return label;
        }

        /** Une carte active l'emporte, puis une carte révoquée, puis l'éligibilité (FR-002). */
        static ListState of(List<MembershipCard> cards, String dueStatus) {
            if (cards.stream().anyMatch(c -> c.getStatus() == CardStatus.ACTIVE)) {
                return ACTIVE;
            }
            if (cards.stream().anyMatch(c -> c.getStatus() == CardStatus.REVOKED)) {
                return REVOKED;
            }
            return "UP_TO_DATE".equals(dueStatus) || "EXEMPT".equals(dueStatus) ? TO_GENERATE : BLOCKED;
        }
    }

    private static String dueLabel(String status) {
        return switch (status == null ? "" : status) {
            case "UP_TO_DATE" -> "À jour";
            case "PARTIAL" -> "Partiel";
            case "LATE" -> "En retard";
            case "EXEMPT" -> "Exempté";
            default -> "Montant à confirmer";
        };
    }

    @Transactional(readOnly = true)
    public MembershipCard find(UUID cardId) {
        return cards.findById(cardId)
                .orElseThrow(
                        () -> new ApiError(HttpStatus.NOT_FOUND, "Carte introuvable", "Cette carte n'existe pas."));
    }

    /** Ce que la carte imprime ; refusé (409) pour une carte révoquée ou remplacée. */
    @Transactional(readOnly = true)
    public CardPrint print(UUID cardId) {
        var card = find(cardId);
        if (card.getStatus() != CardStatus.ACTIVE) {
            throw new ApiError(
                    HttpStatus.CONFLICT,
                    "Carte inactive",
                    "Cette carte a été révoquée ou remplacée : elle ne peut plus être imprimée.");
        }
        return print(card);
    }

    CardPrint print(MembershipCard card) {
        return new CardPrint(
                card.getPrintedName(),
                categoryLabel(card.getCategory()),
                card.memberNumberLabel(),
                card.fiscalYearLabel(),
                card.getValidUntil().atZone(MembershipCard.ZONE).toLocalDate(),
                card.getVerificationCode(),
                verificationUrl(card),
                members.photo(card.getMemberId()).orElse(null));
    }

    /** Planche A4 (FR-007) : 1 à 100 cartes actives et non expirées ; l'impression est journalisée. */
    @Transactional
    public List<CardPrint> sheet(List<UUID> cardIds, UUID author) {
        if (cardIds == null || cardIds.isEmpty() || cardIds.size() > 100) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT, "Sélection invalide", "Choisissez de 1 à 100 cartes à imprimer.");
        }
        var now = clock.instant();
        var found = cards.findAllById(cardIds);
        if (found.size() != cardIds.stream().distinct().count()
                || found.stream().anyMatch(c -> c.getStatus() != CardStatus.ACTIVE || c.isExpired(now))) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Sélection invalide",
                    "Seules les cartes actives de l'exercice peuvent être imprimées sur une planche.");
        }
        events.publishEvent(new ActivityPerformed(
                        author,
                        "card.sheet.printed",
                        CONTENT_TYPE,
                        null,
                        "Planche de " + found.size() + " carte(s)",
                        now)
                .withDetail(found.size() + (found.size() > 1 ? " cartes" : " carte")));
        return found.stream()
                .sorted(java.util.Comparator.comparing(MembershipCard::getPrintedName))
                .map(this::print)
                .toList();
    }

    public int currentFiscalYear() {
        return members.currentFiscalYear();
    }

    public String verificationUrl(MembershipCard card) {
        return siteUrl + "/v/" + card.getVerificationCode();
    }

    /** Coordonnées du club pour l'aperçu du backoffice (le logo par son adresse publique). */
    public record ClubView(String nameFr, String nameAr, String receipt, String phone, String domain, String logoUrl) {}

    public ClubView clubView() {
        var fr = settings.publicItem(Language.FR).settings();
        var ar = settings.publicItem(Language.AR).settings();
        var logo = fr.get("logo");
        return new ClubView(
                value(fr.get("name"), false),
                value(ar.get("name"), false),
                value(fr.get("registration_receipt"), false),
                value(fr.get("main_phone"), true),
                siteDomain(),
                logo == null ? null : logo.value());
    }

    /** Coordonnées du club imprimées sur la carte ; une valeur absente vaut {@code [À CONFIRMER]}. */
    public ClubIdentity club() {
        var fr = settings.publicItem(Language.FR).settings();
        var ar = settings.publicItem(Language.AR).settings();
        return new ClubIdentity(
                value(fr.get("name"), false),
                value(ar.get("name"), false),
                value(fr.get("registration_receipt"), false),
                value(fr.get("main_phone"), true),
                siteDomain(),
                settings.logoPng().orElse(null));
    }

    String siteDomain() {
        try {
            var host = URI.create(siteUrl).getHost();
            return host == null ? ClubIdentity.MISSING : host;
        } catch (IllegalArgumentException e) {
            return ClubIdentity.MISSING;
        }
    }

    private static String value(PublicValue value, boolean display) {
        if (value == null || value.value() == null || value.value().isBlank()) {
            return ClubIdentity.MISSING;
        }
        return display && value.display() != null ? value.display() : value.value();
    }

    /** Statut affiché dans la liste : une carte active dont l'exercice est passé est « expirée ». */
    public static PublicStatus listStatus(MembershipCard card, Instant now) {
        return switch (card.getStatus()) {
            case ACTIVE -> card.isExpired(now) ? PublicStatus.EXPIRED : PublicStatus.VALID;
            case REVOKED -> PublicStatus.REVOKED;
            case REPLACED -> PublicStatus.REPLACED;
        };
    }

    static boolean isLate(String dueStatus) {
        return "LATE".equals(dueStatus) || "PARTIAL".equals(dueStatus);
    }

    /** Libellé arabe d'une catégorie (page publique) ; [À CONFIRMER] par le bureau ; vide si non renseignée. */
    public static String categoryLabelAr(String category) {
        return switch (category == null ? "" : category) {
            case "STUDENT" -> "طالب";
            case "ACTIVE_MEMBER" -> "عضو نشط";
            case "BOARD" -> "المكتب";
            case "SUPPORTER" -> "مناصر";
            default -> "";
        };
    }

    /** Message WhatsApp prérempli (FR-015) : texte dans la langue choisie, lien de vérification, numéro du membre. */
    public record ShareMessage(String text, String verificationUrl, String phone) {}

    @Transactional(readOnly = true)
    public ShareMessage shareMessage(UUID cardId, Language language) {
        var card = find(cardId);
        if (card.getStatus() != CardStatus.ACTIVE) {
            throw new ApiError(
                    HttpStatus.CONFLICT,
                    "Carte inactive",
                    "Cette carte a été révoquée ou remplacée : elle ne peut plus être envoyée.");
        }
        var club = club();
        var url = verificationUrl(card);
        var text = ShareMessages.text(
                language,
                card.getPrintedName(),
                language == Language.AR ? club.nameAr() : club.nameFr(),
                card.fiscalYearLabel(),
                url);
        return new ShareMessage(
                text, url, members.whatsappNumber(card.getMemberId()).orElse(null));
    }

    /** Libellé français d'une catégorie (copie de la carte) ; vide si non renseignée. */
    public static String categoryLabel(String category) {
        return switch (category == null ? "" : category) {
            case "STUDENT" -> "Étudiant";
            case "ACTIVE_MEMBER" -> "Membre actif";
            case "BOARD" -> "Bureau";
            case "SUPPORTER" -> "Sympathisant";
            default -> "";
        };
    }

    private MemberSummary member(UUID memberId) {
        return members.find(memberId)
                .orElseThrow(() -> new ApiError(HttpStatus.NOT_FOUND, "Membre introuvable", "Ce membre n'existe pas."));
    }

    private static void requireEligible(Eligibility eligibility) {
        if (!eligibility.eligible()) {
            throw new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Carte impossible", eligibility.reason());
        }
    }

    private MembershipCard issue(UUID id, MemberSummary member, int fiscalYear, UUID author) {
        int number = member.memberNumber() != null ? member.memberNumber() : members.assignMemberNumber(member.id());
        var holder = new MembershipCard.Holder(member.id(), number, member.name(), member.category());
        for (int attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
            var code = VerificationCode.generate();
            if (!cards.existsByVerificationCode(code)) {
                return cards.saveAndFlush(MembershipCard.issue(id, holder, fiscalYear, code, author, clock.instant()));
            }
        }
        throw new ApiError(HttpStatus.SERVICE_UNAVAILABLE, "Code indisponible", "Réessayez la génération de la carte.");
    }

    private void trace(UUID author, String action, MembershipCard card, String label, String complement) {
        events.publishEvent(
                new ActivityPerformed(author, action, CONTENT_TYPE, card.getId().toString(), label, clock.instant())
                        .withDetail(card.memberNumberLabel() + " · " + complement));
    }

    private static String motive(RevocationReason reason) {
        return "motif : " + (reason == null ? "[À CONFIRMER]" : reason.label().toLowerCase(java.util.Locale.FRENCH));
    }

    Optional<MembershipCard> byCode(String code) {
        return cards.findByVerificationCode(code);
    }
}
