package mr.cjd.site.reports.domain;

import java.io.InputStream;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.content.api.ActionDirectory;
import mr.cjd.site.media.api.PrivateDocuments;
import mr.cjd.site.reports.infra.AllocationRepository;
import mr.cjd.site.reports.infra.GrantRepository;
import mr.cjd.site.team.api.TeamApi;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Subventions (US2, SPEC 015.1) : saisie versionnée, statut, suppression sans rattachement, convention privée, chiffres. */
@Service
public class GrantService {

    static final String TYPE = "GRANT";
    private static final String UNKNOWN_PARTNER = "Partenaire introuvable ou masqué";
    static final String AGREEMENTS_FOLDER = "agreements";
    private static final byte[] PDF = "%PDF-".getBytes(java.nio.charset.StandardCharsets.US_ASCII);

    /** Une subvention, ses chiffres et le nom actuel du partenaire lié ({@code null} sans partenaire). */
    public record View(Grant grant, GrantFigures figures, String partnerName) {

        /** Nom actuel du partenaire lié, sinon le bailleur enregistré (FR-003, R-02). */
        public String funderName() {
            return partnerName == null ? grant.getFunder() : partnerName;
        }
    }

    /**
     * Saisie brute du formulaire, validée ici. {@code funder} est ignoré quand un partenaire est lié ; {@code status}
     * absent : « Accordée » à la création, inchangé à la modification.
     */
    public record Input(
            String funder,
            String title,
            String titleAr,
            BigDecimal grantedAmount,
            LocalDate startDate,
            LocalDate endDate,
            String agreementReference,
            UUID actionId,
            UUID partnerId,
            String status,
            Integer version) {}

    private final GrantRepository grants;
    private final AllocationRepository allocations;
    private final CashFigures figures;
    private final ActionDirectory actions;
    private final TeamApi team;
    private final PrivateDocuments documents;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    GrantService(
            GrantRepository grants,
            AllocationRepository allocations,
            CashFigures figures,
            ActionDirectory actions,
            TeamApi team,
            PrivateDocuments documents,
            ApplicationEventPublisher events,
            Clock clock) {
        this.grants = grants;
        this.allocations = allocations;
        this.figures = figures;
        this.actions = actions;
        this.team = team;
        this.documents = documents;
        this.events = events;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<View> list(String status) {
        List<Grant> found;
        if (status == null || status.isBlank() || status.equals("ONGOING")) {
            found = grants.findByStoredStatusOrderByStartDateDescFunderAsc(GrantStatus.ONGOING);
        } else if (status.equals("CLOSED")) {
            found = grants.findByStoredStatusOrderByStartDateDescFunderAsc(GrantStatus.CLOSED);
        } else if (status.equals("ALL")) {
            found = grants.findAllByOrderByStartDateDescFunderAsc();
        } else {
            throw ReportErrors.field("status", "Filtre inconnu");
        }
        return views(found);
    }

    @Transactional(readOnly = true)
    public View view(UUID id) {
        return views(List.of(find(id))).getFirst();
    }

    /** Opérations rattachées à la subvention, dans l'ordre des dates. */
    @Transactional(readOnly = true)
    public List<CashFigures.TransactionLine> allocated(UUID grantId) {
        var ids = allocations.findByGrantIdIn(List.of(grantId)).stream()
                .map(Allocation::getTransactionId)
                .toList();
        return figures.transactions(ids);
    }

    public Grant find(UUID id) {
        return grants.findById(id).orElseThrow(() -> ReportErrors.notFound("Subvention"));
    }

    private List<View> views(List<Grant> found) {
        if (found.isEmpty()) {
            return List.of();
        }
        var byGrant = new HashMap<UUID, List<UUID>>();
        for (var allocation :
                allocations.findByGrantIdIn(found.stream().map(Grant::getId).toList())) {
            byGrant.computeIfAbsent(allocation.getGrantId(), k -> new ArrayList<>())
                    .add(allocation.getTransactionId());
        }
        var lines = new HashMap<UUID, CashFigures.TransactionLine>();
        figures.transactions(byGrant.values().stream().flatMap(List::stream).toList())
                .forEach(line -> lines.put(line.id(), line));
        var partnerNames = team.partnerNames(found.stream()
                .map(Grant::getPartnerId)
                .filter(java.util.Objects::nonNull)
                .distinct()
                .toList());
        var result = new ArrayList<View>(found.size());
        for (var grant : found) {
            var allocated = byGrant.getOrDefault(grant.getId(), List.of()).stream()
                    .map(lines::get)
                    .filter(java.util.Objects::nonNull)
                    .toList();
            result.add(new View(
                    grant,
                    GrantFigures.of(grant.getGrantedAmount(), allocated),
                    grant.getPartnerId() == null ? null : partnerNames.get(grant.getPartnerId())));
        }
        return result;
    }

    @Transactional
    public View create(Input input, UUID author) {
        var created = new Grant(fields(input, null), author, clock.instant());
        var grant = checkingPartner(() -> grants.saveAndFlush(created));
        log(
                author,
                "grant.created",
                grant,
                "Subvention créée : " + describe(grant),
                ActivityChange.money(grant.getGrantedAmount()) + " · " + titleArAndStatus(grant),
                List.of());
        return view(grant.getId());
    }

    @Transactional
    public View update(UUID id, Input input, UUID author) {
        var grant = find(id);
        ReportErrors.checkVersion(input.version(), grant.getVersion());
        var before = grant.getStatus();
        var fields = fields(input, grant);
        var changes = changes(grant, fields);
        grant.update(fields, author, clock.instant());
        checkingPartner(() -> {
            grants.flush();
            return grant;
        });
        boolean closed = before != GrantStatus.CLOSED && grant.isClosed();
        boolean reopened = before == GrantStatus.CLOSED && !grant.isClosed();
        // Clôturer ou rouvrir garde sa propre trace, celle des boutons de la SPEC 015 ; le reste est une modification.
        if (!changes.isEmpty() || !(closed || reopened)) {
            log(author, "grant.updated", grant, "Subvention modifiée : " + describe(grant), null, changes);
        }
        if (closed || reopened) {
            log(
                    author,
                    closed ? "grant.closed" : "grant.reopened",
                    grant,
                    (closed ? "Subvention clôturée : " : "Subvention rouverte : ") + describe(grant),
                    null,
                    List.of(statusChange(before, grant.getStatus())));
        }
        return view(id);
    }

    /** FR-015 : seulement si aucune opération n'est rattachée ; sinon il faut la clôturer. */
    @Transactional
    public void delete(UUID id, Integer version, UUID author) {
        // Un rattachement simultané attend, puis trouve la subvention supprimée.
        var grant = grants.findForUpdate(id).orElseThrow(() -> ReportErrors.notFound("Subvention"));
        ReportErrors.checkVersion(version, grant.getVersion());
        if (allocations.existsByGrantId(id)) {
            throw ReportErrors.conflict(
                    "GRANT_HAS_ALLOCATIONS",
                    "Des opérations sont rattachées à cette subvention : elle ne peut pas être supprimée."
                            + " Clôturez la subvention.");
        }
        var key = grant.getAgreementKey();
        grants.delete(grant);
        grants.flush();
        log(
                author,
                "grant.deleted",
                grant,
                "Subvention supprimée : " + describe(grant),
                titleArAndStatus(grant),
                List.of());
        if (key != null) {
            afterCommit(() -> documents.delete(key));
        }
    }

    /** Joint ou remplace la convention : un PDF (vérifié par sa signature), 15 Mo au plus, dans l'espace privé. */
    @Transactional
    public View attachAgreement(UUID id, byte[] content, UUID author) {
        var grant = find(id);
        if (content.length > 0 && !startsWith(content, PDF)) {
            throw new ApiError(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Type de fichier refusé", "La convention doit être un PDF.");
        }
        var stored = documents.store(AGREEMENTS_FOLDER, content);
        if (!"application/pdf".equals(stored.contentType())) {
            documents.delete(stored.key());
            throw new ApiError(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Type de fichier refusé", "La convention doit être un PDF.");
        }
        var previous = grant.attachAgreement(stored.key(), stored.size(), author, clock.instant());
        grants.flush();
        // Le journal ne contient jamais le contenu de la convention (FR-013).
        log(author, "grant.agreement.attached", grant, "Convention jointe : " + describe(grant), null, List.of());
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status == STATUS_COMMITTED) {
                        if (previous != null) {
                            documents.delete(previous);
                        }
                    } else {
                        documents.delete(stored.key());
                    }
                }
            });
        }
        return view(id);
    }

    @Transactional(readOnly = true)
    public InputStream readAgreement(Grant grant) {
        if (grant.getAgreementKey() == null) {
            throw ReportErrors.notFound("Convention");
        }
        return documents.read(grant.getAgreementKey());
    }

    /** Intitulés des actions, pour l'affichage. */
    public Map<UUID, String> actionTitles() {
        var titles = new LinkedHashMap<UUID, String>();
        actions.all().forEach(a -> titles.put(a.id(), a.title()));
        return titles;
    }

    /**
     * Saisie nettoyée ; toutes les erreurs sont rendues ensemble, chacune sur son champ (US1-3). {@code current} :
     * subvention modifiée, {@code null} à la création. Son partenaire est accepté même s'il a été masqué depuis (SPEC
     * 007.2) ; le bailleur garde alors le nom enregistré (R-02).
     */
    private Grant.Fields fields(Input input, Grant current) {
        var errors = new ArrayList<ApiError.FieldError>();
        String funder;
        if (input.partnerId() == null) {
            funder = text(errors, "funder", input.funder(), 100, "Indiquez le bailleur", "Le bailleur");
        } else {
            funder = team.visiblePartners().stream()
                    .filter(p -> p.id().equals(input.partnerId()))
                    .map(TeamApi.PartnerView::name)
                    .findFirst()
                    .orElseGet(() -> current != null && input.partnerId().equals(current.getPartnerId())
                            ? current.getFunder()
                            : null);
            if (funder == null) {
                errors.add(new ApiError.FieldError("partnerId", UNKNOWN_PARTNER));
            }
        }
        var title = text(errors, "title", input.title(), 140, "Indiquez l'objet en français", "L'objet");
        var titleAr = text(errors, "titleAr", input.titleAr(), 140, null, "L'objet en arabe");
        long amount = amount(errors, input.grantedAmount());
        if (input.startDate() == null) {
            errors.add(new ApiError.FieldError("startDate", "Indiquez la date de début"));
        }
        if (input.endDate() == null) {
            errors.add(new ApiError.FieldError("endDate", "Indiquez la date de fin"));
        } else if (input.startDate() != null && input.endDate().isBefore(input.startDate())) {
            errors.add(new ApiError.FieldError("endDate", "La fin doit être le même jour ou après le début"));
        }
        var status = status(errors, input.status(), current);
        var reference = text(errors, "agreementReference", input.agreementReference(), 100, null, "La référence");
        if (input.actionId() != null && actions.find(input.actionId()).isEmpty()) {
            errors.add(new ApiError.FieldError("actionId", "Action introuvable"));
        }
        if (!errors.isEmpty()) {
            throw new ApiError(
                    HttpStatus.BAD_REQUEST,
                    "Saisie invalide",
                    errors.size() == 1 ? errors.getFirst().message() : "Certains champs sont invalides.",
                    null,
                    errors);
        }
        return new Grant.Fields(
                funder,
                title,
                titleAr,
                amount,
                input.startDate(),
                input.endDate(),
                reference,
                input.actionId(),
                input.partnerId(),
                status);
    }

    private static long amount(List<ApiError.FieldError> errors, BigDecimal value) {
        if (value == null) {
            errors.add(new ApiError.FieldError("grantedAmount", "Indiquez le montant accordé"));
            return 0;
        }
        long amount;
        try {
            amount = value.longValueExact();
        } catch (ArithmeticException e) {
            amount = 0;
        }
        if (amount <= 0) {
            errors.add(new ApiError.FieldError(
                    "grantedAmount", "Le montant doit être un nombre entier de MRU supérieur à 0"));
        }
        return amount;
    }

    private static GrantStatus status(List<ApiError.FieldError> errors, String value, Grant current) {
        if (value == null) {
            return current == null ? GrantStatus.GRANTED : current.getStatus();
        }
        for (var status : GrantStatus.values()) {
            if (status.name().equals(value)) {
                return status;
            }
        }
        errors.add(new ApiError.FieldError("status", "Statut inconnu"));
        return null;
    }

    /** Le partenaire choisi peut être supprimé entre la vérification et l'écriture : la référence le refuse. */
    private static Grant checkingPartner(Supplier<Grant> write) {
        try {
            return write.get();
        } catch (DataIntegrityViolationException e) {
            if (String.valueOf(e.getMostSpecificCause().getMessage()).contains("grant_funding_partner")) {
                throw unknownPartner();
            }
            throw e;
        }
    }

    private static ApiError unknownPartner() {
        return ReportErrors.field("partnerId", UNKNOWN_PARTNER);
    }

    /** Texte d'une ligne nettoyé ; vide : {@code null}, avec une erreur si {@code missing} est donné. */
    private static String text(
            List<ApiError.FieldError> errors, String field, String value, int max, String missing, String name) {
        var clean = value == null ? "" : value.strip().replaceAll("\\s+", " ");
        if (clean.isEmpty()) {
            if (missing != null) {
                errors.add(new ApiError.FieldError(field, missing));
            }
            return null;
        }
        if (clean.length() > max) {
            errors.add(new ApiError.FieldError(field, name + " fait au plus " + max + " caractères"));
        }
        return clean;
    }

    private static boolean startsWith(byte[] content, byte[] prefix) {
        if (content.length < prefix.length) {
            return false;
        }
        for (int i = 0; i < prefix.length; i++) {
            if (content[i] != prefix[i]) {
                return false;
            }
        }
        return true;
    }

    private static String describe(Grant grant) {
        return grant.getFunder() + " · " + grant.getTitle();
    }

    /** Objet arabe, s'il est saisi, et statut : complément des traces de création et de suppression (FR-012). */
    private static String titleArAndStatus(Grant grant) {
        return (grant.getTitleAr() == null ? "" : grant.getTitleAr() + " · ")
                + grant.getStatus().label();
    }

    private static ActivityChange statusChange(GrantStatus before, GrantStatus after) {
        return ActivityChange.of(
                "statut",
                before.label().toLowerCase(java.util.Locale.FRENCH),
                after.label().toLowerCase(java.util.Locale.FRENCH));
    }

    private void log(
            UUID author, String action, Grant grant, String label, String complement, List<ActivityChange> changes) {
        events.publishEvent(
                new ActivityPerformed(author, action, TYPE, grant.getId().toString(), label, clock.instant())
                        .withDetail(complement == null ? describe(grant) : describe(grant) + " · " + complement)
                        .withChanges(changes));
    }

    /**
     * Champs modifiés, à calculer avant la mise à jour ; action et partenaire liés sont cités sans valeur. Une clôture
     * ou une réouverture n'y figure pas : elle a sa propre trace.
     */
    private static List<ActivityChange> changes(Grant before, Grant.Fields after) {
        boolean closingOrReopening = before.isClosed() != (after.status() == GrantStatus.CLOSED);
        var changes = ActivityChange.collect()
                .value("bailleur", before.getFunder(), after.funder())
                .value("objet (français)", before.getTitle(), after.title())
                .value("objet (arabe)", before.getTitleAr(), after.titleAr())
                .value(
                        "montant accordé",
                        ActivityChange.money(before.getGrantedAmount()),
                        ActivityChange.money(after.grantedAmount()))
                .value("début", ActivityChange.day(before.getStartDate()), ActivityChange.day(after.startDate()))
                .value("fin", ActivityChange.day(before.getEndDate()), ActivityChange.day(after.endDate()))
                .value("référence de la convention", before.getAgreementReference(), after.agreementReference())
                .masked("action liée", before.getActionId(), after.actionId())
                .masked("partenaire lié", before.getPartnerId(), after.partnerId());
        if (!closingOrReopening) {
            var status = statusChange(before.getStatus(), after.status());
            changes.value(status.field(), status.from(), status.to());
        }
        return changes.list();
    }

    private static void afterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }
}
