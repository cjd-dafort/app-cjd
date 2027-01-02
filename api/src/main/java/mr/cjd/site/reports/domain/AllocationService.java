package mr.cjd.site.reports.domain;

import java.time.Clock;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.content.api.ActionDirectory;
import mr.cjd.site.reports.infra.AllocationHistoryRepository;
import mr.cjd.site.reports.infra.AllocationRepository;
import mr.cjd.site.reports.infra.GrantRepository;
import mr.cjd.site.team.api.TeamApi;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Rattachement d'une opération à une subvention et/ou à une action (US2, FR-005) : la ligne de caisse n'est jamais
 * modifiée ; chaque changement est tracé (qui, quand, avant, après) et inscrit au journal d'activité.
 */
@Service
public class AllocationService {

    static final String TYPE = "CASH_TRANSACTION";

    /** Rattachement actuel (vide si aucun) et historique, du plus récent au plus ancien. */
    public record View(
            UUID transactionId, UUID grantId, UUID actionId, Integer version, List<AllocationHistory> history) {}

    public record Option(UUID id, String label, String logoUrl) {

        Option(UUID id, String label) {
            this(id, label, null);
        }
    }

    /** Subventions non clôturées et actions (rattachement) ; partenaires visibles (logo d'une subvention, SPEC 007). */
    public record Options(List<Option> grants, List<Option> actions, List<Option> partners) {}

    private final AllocationRepository allocations;
    private final AllocationHistoryRepository history;
    private final GrantRepository grants;
    private final CashFigures figures;
    private final ActionDirectory actions;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final TeamApi team;

    AllocationService(
            AllocationRepository allocations,
            AllocationHistoryRepository history,
            GrantRepository grants,
            CashFigures figures,
            ActionDirectory actions,
            ApplicationEventPublisher events,
            Clock clock,
            TeamApi team) {
        this.team = team;
        this.allocations = allocations;
        this.history = history;
        this.grants = grants;
        this.figures = figures;
        this.actions = actions;
        this.events = events;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Options options() {
        var ongoing = grants.findByStoredStatusOrderByStartDateDescFunderAsc(GrantStatus.ONGOING).stream()
                .map(g -> new Option(g.getId(), g.getFunder() + " · " + g.getTitle()))
                .toList();
        var all = actions.all().stream()
                .map(a -> new Option(
                        a.id(), a.schoolYear() == null ? a.title() : a.title() + " (" + a.schoolYear() + ")"))
                .toList();
        var partners = team.visiblePartners().stream()
                .map(p -> new Option(
                        p.id(), p.name(), p.logo() == null ? null : p.logo().src()))
                .toList();
        return new Options(ongoing, all, partners);
    }

    @Transactional(readOnly = true)
    public View view(UUID transactionId) {
        figures.transaction(transactionId).orElseThrow(() -> ReportErrors.notFound("Opération"));
        return current(transactionId);
    }

    private View current(UUID transactionId) {
        var trail = history.findByTransactionIdOrderByChangedAtDesc(transactionId);
        return allocations
                .findById(transactionId)
                .map(a -> new View(transactionId, a.getGrantId(), a.getActionId(), a.getVersion(), trail))
                .orElseGet(() -> new View(transactionId, null, null, null, trail));
    }

    /** Ajoute, change ou retire (les deux à {@code null}) le rattachement. */
    @Transactional
    public View allocate(UUID transactionId, UUID grantId, UUID actionId, Integer version, UUID author) {
        // Verrous avant toute lecture, dans le même ordre que le lot : une clôture ou un lot simultané attend.
        if (grantId != null) {
            grants.findForUpdate(grantId);
        }
        figures.lock(List.of(transactionId));
        var line = figures.transaction(transactionId).orElseThrow(() -> ReportErrors.notFound("Opération"));
        if ("TRANSFER".equals(line.type()) || line.reversal()) {
            throw ReportErrors.unprocessable(
                    "NOT_ALLOCATABLE",
                    "Cette opération ne peut pas être rattachée : un transfert entre comptes ou une contre-passation"
                            + " ne finance ni ne dépense rien.");
        }
        if (line.datePending()) {
            throw ReportErrors.unprocessable(
                    "NOT_ALLOCATABLE", "Cette opération a une date à confirmer : confirmez-la avant de la rattacher.");
        }
        var existing = allocations.findById(transactionId).orElse(null);
        if (existing != null) {
            ReportErrors.checkVersion(version, existing.getVersion());
        }
        UUID grantBefore = existing == null ? null : existing.getGrantId();
        UUID actionBefore = existing == null ? null : existing.getActionId();
        if (grantId != null && !grantId.equals(grantBefore)) {
            var grant =
                    grants.findById(grantId).orElseThrow(() -> ReportErrors.field("grantId", "Subvention introuvable"));
            if (grant.isClosed()) {
                throw ReportErrors.grantClosed();
            }
        }
        if (actionId != null
                && !actionId.equals(actionBefore)
                && actions.find(actionId).isEmpty()) {
            throw ReportErrors.field("actionId", "Action introuvable");
        }
        if (java.util.Objects.equals(grantId, grantBefore) && java.util.Objects.equals(actionId, actionBefore)) {
            return current(transactionId);
        }
        var now = clock.instant();
        if (grantId == null && actionId == null) {
            allocations.delete(existing);
        } else {
            var allocation = existing == null ? new Allocation(transactionId) : existing;
            allocation.set(grantId, actionId, author, now);
            allocations.save(allocation);
        }
        allocations.flush();
        history.save(new AllocationHistory(transactionId, grantBefore, grantId, actionBefore, actionId, author, now));
        events.publishEvent(new ActivityPerformed(
                        author,
                        "cash.transaction.allocated",
                        TYPE,
                        transactionId.toString(),
                        label(line, grantId, actionId),
                        now)
                .withDetail(line.label())
                .withChanges(ActivityChange.collect()
                        .value("subvention", grantName(grantBefore), grantName(grantId))
                        .value("action", actionTitle(actionBefore), actionTitle(actionId))
                        .list()));
        return current(transactionId);
    }

    private String grantName(UUID id) {
        return id == null
                ? null
                : grants.findById(id)
                        .map(g -> g.getFunder() + " · " + g.getTitle())
                        .orElse(null);
    }

    private String actionTitle(UUID id) {
        return id == null ? null : actions.find(id).map(a -> a.title()).orElse(null);
    }

    private String label(CashFigures.TransactionLine line, UUID grantId, UUID actionId) {
        if (grantId == null && actionId == null) {
            return "Rattachement retiré : " + line.label();
        }
        var parts = new java.util.ArrayList<String>();
        if (grantId != null) {
            grants.findById(grantId).ifPresent(g -> parts.add("subvention " + g.getFunder()));
        }
        if (actionId != null) {
            actions.find(actionId).ifPresent(a -> parts.add("action " + a.title()));
        }
        return "Opération « " + line.label() + " » rattachée : " + String.join(", ", parts);
    }
}
