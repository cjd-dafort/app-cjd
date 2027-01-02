package mr.cjd.site.cashbook.web.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.TransactionStatus;
import mr.cjd.site.cashbook.domain.TransactionType;

public record TransactionDetail(
        UUID id,
        /** « OP-2026-0142 » (SPEC 013.1). */
        String number,
        TransactionType type,
        LocalDate date,
        /** Exercice de la date (1er septembre), par exemple « 2025-2026 ». */
        String fiscalYear,
        long amount,
        long signedAmount,
        String label,
        String payee,
        boolean donorAnonymous,
        boolean donorNamePublic,
        UUID categoryId,
        String categoryName,
        UUID accountId,
        String accountName,
        UUID targetAccountId,
        String targetAccountName,
        TransactionStatus status,
        boolean reversal,
        UUID reversalOfId,
        UUID reversedById,
        /** Libellé de la contre-passation d'une opération annulée. */
        String reversalLabel,
        ReceiptDto receipt,
        List<ReceiptDto> receipts,
        String createdBy,
        String createdByRole,
        Instant createdAt,
        String decidedBy,
        Instant decidedAt,
        String rejectReason,
        String cancelledBy,
        Instant cancelledAt,
        String cancelReason,
        List<HistoryEntry> history,
        boolean canEdit,
        boolean canDecide,
        boolean canCancel,
        boolean countGap,
        boolean monthClosed,
        /** Opération reprise des classeurs du club (SPEC 038). */
        boolean imported,
        boolean datePending,
        boolean canAddReceipt,
        /** Autres parts du même versement, réparti sur plusieurs exercices ; vide sinon. */
        List<Part> otherParts,
        int version) {

    /** {@code receipt} : justificatif joint à cette part, qui vaut pour tout le versement. */
    public record Part(UUID id, String number, String label, long amount, ReceiptDto receipt) {}

    public record HistoryEntry(String action, String by, Instant at, List<Change> changes) {}

    public record Change(String field, String from, String to) {}
}
