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

/** Subventions (US2) : saisie versionnée, clôture, suppression sans rattachement, convention privée, chiffres. */
@Service
public class GrantService {

    static final String TYPE = "GRANT";
    static final String AGREEMENTS_FOLDER = "agreements";
    private static final byte[] PDF = "%PDF-".getBytes(java.nio.charset.StandardCharsets.US_ASCII);

    /** Une subvention et ses chiffres. */
    public record View(Grant grant, GrantFigures figures) {}

    /** Saisie brute du formulaire, validée ici. */
    public record Input(
            String funder,
            String title,
            BigDecimal grantedAmount,
            LocalDate startDate,
            LocalDate endDate,
            String agreementReference,
            UUID actionId,
            UUID partnerId,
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
            found = grants.findByStatusOrderByStartDateDescFunderAsc(GrantStatus.ONGOING);
        } else if (status.equals("CLOSED")) {
            found = grants.findByStatusOrderByStartDateDescFunderAsc(GrantStatus.CLOSED);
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
        var result = new ArrayList<View>(found.size());
        for (var grant : found) {
            var allocated = byGrant.getOrDefault(grant.getId(), List.of()).stream()
                    .map(lines::get)
                    .filter(java.util.Objects::nonNull)
                    .toList();
            result.add(new View(grant, GrantFigures.of(grant.getGrantedAmount(), allocated)));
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
                ActivityChange.money(grant.getGrantedAmount()),
                List.of());
        return view(grant.getId());
    }

    @Transactional
    public View update(UUID id, Input input, UUID author) {
        var grant = find(id);
        ReportErrors.checkVersion(input.version(), grant.getVersion());
        var fields = fields(input, grant.getPartnerId());
        var changes = changes(grant, fields);
        grant.update(fields, author, clock.instant());
        checkingPartner(() -> {
            grants.flush();
            return grant;
        });
        log(author, "grant.updated", grant, "Subvention modifiée : " + describe(grant), null, changes);
        return view(id);
    }

    @Transactional
    public View close(UUID id, Integer version, UUID author) {
        var grant = find(id);
        ReportErrors.checkVersion(version, grant.getVersion());
        if (grant.isOngoing()) {
            grant.close(author, clock.instant());
            grants.flush();
            log(
                    author,
                    "grant.closed",
                    grant,
                    "Subvention clôturée : " + describe(grant),
                    null,
                    List.of(ActivityChange.of("statut", "en cours", "clôturée")));
        }
        return view(id);
    }

    @Transactional
    public View reopen(UUID id, Integer version, UUID author) {
        var grant = find(id);
        ReportErrors.checkVersion(version, grant.getVersion());
        if (!grant.isOngoing()) {
            grant.reopen(author, clock.instant());
            grants.flush();
            log(
                    author,
                    "grant.reopened",
                    grant,
                    "Subvention rouverte : " + describe(grant),
                    null,
                    List.of(ActivityChange.of("statut", "clôturée", "en cours")));
        }
        return view(id);
    }

    /** FR-015 : seulement si aucune opération n'est rattachée ; sinon il faut la clôturer. */
    @Transactional
    public void delete(UUID id, Integer version, UUID author) {
        var grant = find(id);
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
        log(author, "grant.deleted", grant, "Subvention supprimée : " + describe(grant), null, List.of());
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

    /** {@code linked} : partenaire déjà rattaché, accepté tel quel même s'il a été masqué depuis (SPEC 007.2). */
    private Grant.Fields fields(Input input, UUID linked) {
        var funder = text("funder", input.funder(), 100, "Indiquez le bailleur", "Le bailleur");
        var title = text("title", input.title(), 140, "Indiquez l'intitulé", "L'intitulé");
        if (input.grantedAmount() == null) {
            throw ReportErrors.field("grantedAmount", "Indiquez le montant accordé");
        }
        long amount;
        try {
            amount = input.grantedAmount().longValueExact();
        } catch (ArithmeticException e) {
            throw ReportErrors.field("grantedAmount", "Le montant doit être un nombre entier de MRU supérieur à 0");
        }
        if (amount <= 0) {
            throw ReportErrors.field("grantedAmount", "Le montant doit être un nombre entier de MRU supérieur à 0");
        }
        if (input.startDate() == null) {
            throw ReportErrors.field("startDate", "Indiquez la date de début");
        }
        if (input.endDate() == null) {
            throw ReportErrors.field("endDate", "Indiquez la date de fin");
        }
        if (input.endDate().isBefore(input.startDate())) {
            throw ReportErrors.field("endDate", "La fin doit être le même jour ou après le début");
        }
        String reference = null;
        if (input.agreementReference() != null && !input.agreementReference().isBlank()) {
            reference = input.agreementReference().strip();
            if (reference.length() > 100) {
                throw ReportErrors.field("agreementReference", "La référence fait au plus 100 caractères");
            }
        }
        if (input.actionId() != null && actions.find(input.actionId()).isEmpty()) {
            throw ReportErrors.field("actionId", "Action introuvable");
        }
        if (input.partnerId() != null
                && !input.partnerId().equals(linked)
                && team.visiblePartners().stream().noneMatch(p -> p.id().equals(input.partnerId()))) {
            throw unknownPartner();
        }
        return new Grant.Fields(
                funder,
                title,
                amount,
                input.startDate(),
                input.endDate(),
                reference,
                input.actionId(),
                input.partnerId());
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
        return ReportErrors.field("partnerId", "Partenaire introuvable ou masqué");
    }

    private static String text(String field, String value, int max, String missing, String name) {
        var clean = value == null ? "" : value.strip().replaceAll("\\s+", " ");
        if (clean.isEmpty()) {
            throw ReportErrors.field(field, missing);
        }
        if (clean.length() > max) {
            throw ReportErrors.field(field, name + " fait au plus " + max + " caractères");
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

    private void log(
            UUID author, String action, Grant grant, String label, String complement, List<ActivityChange> changes) {
        events.publishEvent(
                new ActivityPerformed(author, action, TYPE, grant.getId().toString(), label, clock.instant())
                        .withDetail(complement == null ? describe(grant) : describe(grant) + " · " + complement)
                        .withChanges(changes));
    }

    /** Champs modifiés, à calculer avant la mise à jour ; action et partenaire liés sont cités sans valeur. */
    private static List<ActivityChange> changes(Grant before, Grant.Fields after) {
        return ActivityChange.collect()
                .value("bailleur", before.getFunder(), after.funder())
                .value("intitulé", before.getTitle(), after.title())
                .value(
                        "montant accordé",
                        ActivityChange.money(before.getGrantedAmount()),
                        ActivityChange.money(after.grantedAmount()))
                .value("début", ActivityChange.day(before.getStartDate()), ActivityChange.day(after.startDate()))
                .value("fin", ActivityChange.day(before.getEndDate()), ActivityChange.day(after.endDate()))
                .value("référence de la convention", before.getAgreementReference(), after.agreementReference())
                .masked("action liée", before.getActionId(), after.actionId())
                .masked("partenaire lié", before.getPartnerId(), after.partnerId())
                .list();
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
