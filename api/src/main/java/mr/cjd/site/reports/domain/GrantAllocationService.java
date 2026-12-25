package mr.cjd.site.reports.domain;

import java.time.LocalDate;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.reports.infra.AllocationRepository;
import mr.cjd.site.reports.infra.GrantRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Rattachement de plusieurs opérations depuis la fiche d'une subvention (SPEC 015.1, US3, R-03) : choix proposé, puis
 * lot « tout ou rien » où chaque opération passe par la règle et la trace d'{@link AllocationService}.
 */
@Service
public class GrantAllocationService {

    /** Opérations rattachées en une fois, et opérations proposées à la fois (FR-008). */
    static final int MAX = 100;

    /** {@code outsidePeriod} : datée hors de la période de la subvention, donc signalée. */
    public record Choice(
            UUID id,
            LocalDate date,
            String type,
            String label,
            String category,
            long amount,
            String status,
            boolean outsidePeriod) {}

    /** {@code total} : nombre d'opérations trouvées, dont {@value #MAX} au plus sont renvoyées. */
    public record Choices(int total, List<Choice> items) {}

    private final GrantRepository grants;
    private final AllocationRepository allocations;
    private final AllocationService allocationService;
    private final GrantReportService reports;
    private final CashFigures figures;

    GrantAllocationService(
            GrantRepository grants,
            AllocationRepository allocations,
            AllocationService allocationService,
            GrantReportService reports,
            CashFigures figures) {
        this.grants = grants;
        this.allocations = allocations;
        this.allocationService = allocationService;
        this.reports = reports;
        this.figures = figures;
    }

    /** Opérations rattachables ; aucune si la subvention est clôturée (FR-009). */
    @Transactional(readOnly = true)
    public Choices allocatable(UUID grantId, String text, String type, boolean allDates) {
        var grant = grants.findById(grantId).orElseThrow(() -> ReportErrors.notFound("Subvention"));
        var wantedType = type == null || type.isBlank() ? null : type;
        if (wantedType != null && !wantedType.equals("INCOME") && !wantedType.equals("EXPENSE")) {
            throw ReportErrors.field("type", "Filtre inconnu");
        }
        if (grant.isClosed()) {
            return new Choices(0, List.of());
        }
        // PostgreSQL refuse le caractère nul dans un texte.
        var wantedText = text == null ? "" : text.replace("\0", "").strip();
        var found = figures.allocatable(new CashFigures.AllocatableSearch(
                wantedText.isEmpty() ? null : wantedText,
                wantedType,
                allDates ? null : grant.getStartDate(),
                allDates ? null : grant.getEndDate(),
                allocations.transactionsWithGrant(),
                MAX));
        return new Choices(
                found.total(),
                found.lines().stream()
                        .map(t -> new Choice(
                                t.id(),
                                t.date(),
                                t.type(),
                                t.label(),
                                t.categoryFr(),
                                t.amount(),
                                t.status(),
                                t.date().isBefore(grant.getStartDate())
                                        || t.date().isAfter(grant.getEndDate())))
                        .toList());
    }

    /** Rattache toutes les opérations ou aucune ; la première refusée est nommée. L'action déjà liée est conservée. */
    @Transactional
    public GrantReport allocate(UUID grantId, List<UUID> transactionIds, UUID author) {
        var ids = checked(transactionIds);
        // Verrou pris avant toute lecture : une clôture simultanée attend la fin du lot, ou le lot voit la clôture.
        var grant = grants.findForUpdate(grantId).orElseThrow(() -> ReportErrors.notFound("Subvention"));
        if (grant.isClosed()) {
            throw ReportErrors.grantClosed();
        }
        var lines = figures.transactions(ids).stream()
                .collect(Collectors.toMap(CashFigures.TransactionLine::id, Function.identity()));
        var existing = allocations.findAllById(ids).stream()
                .collect(Collectors.toMap(Allocation::getTransactionId, Function.identity()));
        for (var id : ids) {
            checkAllocatable(id, lines.get(id));
            if (existing.containsKey(id) && existing.get(id).getGrantId() != null) {
                throw alreadyAllocated(lines.get(id));
            }
        }
        // Toujours dans le même ordre : deux lots simultanés ne se bloquent pas l'un l'autre.
        for (var id : ids.stream().sorted().toList()) {
            var allocation = existing.get(id);
            try {
                allocationService.allocate(
                        id,
                        grantId,
                        allocation == null ? null : allocation.getActionId(),
                        allocation == null ? null : allocation.getVersion(),
                        author);
            } catch (DataIntegrityViolationException | OptimisticLockingFailureException e) {
                // Rattachée par quelqu'un d'autre entre la vérification et l'écriture.
                throw alreadyAllocated(lines.get(id));
            }
        }
        return reports.report(grantId);
    }

    private static LinkedHashSet<UUID> checked(List<UUID> transactionIds) {
        String message = null;
        if (transactionIds == null
                || transactionIds.isEmpty()
                || transactionIds.stream().anyMatch(Objects::isNull)) {
            message = "Cochez au moins une opération";
        } else if (transactionIds.size() > MAX) {
            message = "Rattachez au plus " + MAX + " opérations à la fois ; confirmez en plusieurs fois";
        }
        if (message != null) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Saisie invalide",
                    message,
                    null,
                    List.of(new ApiError.FieldError("transactionIds", message)));
        }
        return new LinkedHashSet<>(transactionIds);
    }

    private static void checkAllocatable(UUID id, CashFigures.TransactionLine line) {
        String reason = null;
        if (line == null) {
            reason = "Une opération cochée n'existe pas. Rechargez la liste.";
        } else if ("TRANSFER".equals(line.type())) {
            reason = named(line) + " ne peut pas être rattachée : c'est un transfert entre comptes.";
        } else if (line.reversal()) {
            reason = named(line) + " ne peut pas être rattachée : c'est une contre-passation.";
        } else if ("REJECTED".equals(line.status())) {
            reason = named(line) + " ne peut plus être rattachée : elle a été rejetée.";
        } else if ("CANCELLED".equals(line.status())) {
            reason = named(line) + " ne peut plus être rattachée : elle a été annulée.";
        }
        if (reason != null) {
            throw ReportErrors.unprocessable("NOT_ALLOCATABLE", reason).with("transactionId", id);
        }
    }

    private static ApiError alreadyAllocated(CashFigures.TransactionLine line) {
        return ReportErrors.conflict("ALREADY_ALLOCATED", named(line) + " est déjà rattachée à une subvention.")
                .with("transactionId", line.id());
    }

    private static String named(CashFigures.TransactionLine line) {
        return "L'opération « " + line.label() + " »";
    }
}
