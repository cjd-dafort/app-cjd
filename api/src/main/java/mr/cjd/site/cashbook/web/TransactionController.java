package mr.cjd.site.cashbook.web;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.cashbook.domain.CashTransaction;
import mr.cjd.site.cashbook.domain.TransactionService;
import mr.cjd.site.cashbook.domain.TransactionStatus;
import mr.cjd.site.cashbook.domain.TransactionType;
import mr.cjd.site.cashbook.infra.TransactionQueries;
import mr.cjd.site.cashbook.web.dto.Decision;
import mr.cjd.site.cashbook.web.dto.Reason;
import mr.cjd.site.cashbook.web.dto.ReceiptDto;
import mr.cjd.site.cashbook.web.dto.TransactionDetail;
import mr.cjd.site.cashbook.web.dto.TransactionInput;
import mr.cjd.site.cashbook.web.dto.TransactionPage;
import mr.cjd.site.cashbook.web.dto.TransactionSummary;
import mr.cjd.site.common.ApiError;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Opérations de caisse (US2 à US7) : saisie et lecture ADMIN + TREASURER ; validation, rejet et annulation ADMIN
 * (contrat : contracts/cashbook-api.yaml).
 */
@RestController
@RequestMapping("/api/admin/cashbook/transactions")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class TransactionController {

    private final TransactionService service;
    private final java.time.Clock clock;

    TransactionController(TransactionService service, java.time.Clock clock) {
        this.service = service;
        this.clock = clock;
    }

    @GetMapping
    TransactionPage list(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) TransactionType type,
            @RequestParam(required = false) TransactionStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @AuthenticationPrincipal CurrentUser actor) {
        var result = service.journal(
                new TransactionQueries.Filter(from, to, accountId, categoryId, type, status), page, size);
        var names = service.names(TransactionQueries.users(result.items()));
        return new TransactionPage(
                result.items().stream()
                        .map(row -> TransactionSummary.of(
                                row, names.get(row.createdBy()), canDecide(actor, row.status(), row.createdBy())))
                        .toList(),
                Math.max(0, page),
                Math.clamp(size, 1, 200),
                result.total(),
                result.incomeTotal(),
                result.expenseTotal());
    }

    @GetMapping("/export.csv")
    ResponseEntity<byte[]> export(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) TransactionType type,
            @RequestParam(required = false) TransactionStatus status,
            @AuthenticationPrincipal CurrentUser actor) {
        var csv = service.export(
                new TransactionQueries.Filter(from, to, accountId, categoryId, type, status), actor.id());
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("caisse-" + LocalDate.now(clock) + ".csv")
                                .build()
                                .toString())
                .body(csv);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    TransactionDetail create(@RequestBody TransactionInput input, @AuthenticationPrincipal CurrentUser actor) {
        return detail(service.create(input.toInput(), actor.id()), actor);
    }

    @GetMapping("/{id}")
    TransactionDetail read(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        return detail(service.find(id), actor);
    }

    @PutMapping("/{id}")
    TransactionDetail edit(
            @PathVariable UUID id, @RequestBody TransactionInput input, @AuthenticationPrincipal CurrentUser actor) {
        return detail(service.edit(id, input.toInput(), actor.id()), actor);
    }

    /** Une opération ne se supprime jamais (FR-006) : elle s'annule par contre-passation. */
    @DeleteMapping("/{id}")
    void delete(@PathVariable UUID id) {
        throw new ApiError(
                HttpStatus.METHOD_NOT_ALLOWED,
                "Suppression impossible",
                "Une opération de caisse ne se supprime pas : annulez-la plutôt.");
    }

    @PostMapping("/{id}/validate")
    @PreAuthorize("hasRole('ADMIN')")
    TransactionDetail validate(
            @PathVariable UUID id,
            @RequestBody(required = false) Decision decision,
            @AuthenticationPrincipal CurrentUser actor) {
        var d = decision == null ? new Decision(null, null) : decision;
        return detail(service.validate(id, d.version(), d.confirmedWarnings(), actor.id()), actor);
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    TransactionDetail reject(
            @PathVariable UUID id, @RequestBody Reason reason, @AuthenticationPrincipal CurrentUser actor) {
        return detail(service.reject(id, reason.reason(), reason.version(), actor.id()), actor);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasRole('ADMIN')")
    TransactionDetail cancel(
            @PathVariable UUID id, @RequestBody Reason reason, @AuthenticationPrincipal CurrentUser actor) {
        return detail(service.cancel(id, reason.reason(), reason.version(), actor.id()), actor);
    }

    private TransactionDetail detail(CashTransaction t, CurrentUser actor) {
        var history = service.history(t.getId());
        var ids = new ArrayList<UUID>();
        ids.add(t.getCreatedBy());
        ids.add(t.getDecidedBy());
        ids.add(t.getCancelledBy());
        history.forEach(h -> ids.add(h.userId()));
        var names = service.names(ids);
        var changes = service.changesOf(t.getId());
        var reversal = service.reversalOf(t.getId());
        var monthClosed = service.inClosedMonth(t);
        long sign = t.getType() == TransactionType.EXPENSE ? -1 : 1;
        if (t.getReversalOfId() != null) {
            sign = -sign;
        }
        return new TransactionDetail(
                t.getId(),
                t.getNumber(),
                t.getType(),
                t.getDate(),
                FiscalYear.of(t.getDate()).label(),
                t.getAmount(),
                sign * t.getAmount(),
                t.getLabel(),
                t.getPayee(),
                t.getCategoryId(),
                service.categoryName(t.getCategoryId()),
                t.getAccountId(),
                service.accountName(t.getAccountId()),
                t.getTargetAccountId(),
                service.accountName(t.getTargetAccountId()),
                t.getStatus(),
                t.getReversalOfId() != null,
                t.getReversalOfId(),
                reversal == null ? null : reversal.getId(),
                reversal == null ? null : reversal.getLabel(),
                ReceiptDto.of(service.receiptOf(t.getId())),
                service.receiptSeriesOf(t.getId()).stream().map(ReceiptDto::of).toList(),
                names.get(t.getCreatedBy()),
                t.getCreatedAt(),
                t.getDecidedBy() == null ? null : names.get(t.getDecidedBy()),
                t.getDecidedAt(),
                t.getRejectReason(),
                t.getCancelledBy() == null ? null : names.get(t.getCancelledBy()),
                t.getCancelledAt(),
                t.getCancelReason(),
                history.stream()
                        .map(h -> new TransactionDetail.HistoryEntry(
                                h.action(),
                                h.userId() == null ? null : names.get(h.userId()),
                                h.at(),
                                "cash.transaction.updated".equals(h.action())
                                        ? changes.getOrDefault(h.at(), List.of()).stream()
                                                .map(c -> new TransactionDetail.Change(c.field(), c.from(), c.to()))
                                                .toList()
                                        : List.of()))
                        .toList(),
                !monthClosed && t.editableBy(actor.id(), clock.instant()),
                canDecide(actor, t.getStatus(), t.getCreatedBy()),
                actor.admin() && t.getStatus() == TransactionStatus.VALIDATED && t.getReversalOfId() == null,
                t.isCountGap(),
                monthClosed,
                t.getVersion());
    }

    /**
     * Droit de décider (FR-005, FR-018) : administrateur, dépense en attente, auteur différent. Seule règle pour la
     * liste et le détail ; l'entité refait le contrôle à la décision (`CashTransaction.validate` / `reject`).
     */
    private static boolean canDecide(CurrentUser actor, TransactionStatus status, java.util.UUID createdBy) {
        return actor.admin()
                && status == TransactionStatus.PENDING
                && !actor.id().equals(createdBy);
    }
}
