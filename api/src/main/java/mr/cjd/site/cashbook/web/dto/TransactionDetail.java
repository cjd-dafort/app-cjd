package mr.cjd.site.cashbook.web.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.TransactionStatus;
import mr.cjd.site.cashbook.domain.TransactionType;

public record TransactionDetail(
        UUID id,
        TransactionType type,
        LocalDate date,
        /** Exercice de la date (1er septembre), par exemple « 2025-2026 ». */
        String fiscalYear,
        long amount,
        long signedAmount,
        String label,
        String payee,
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
        ReceiptDto receipt,
        List<ReceiptDto> receipts,
        String createdBy,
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
        int version) {

    public record HistoryEntry(String action, String by, Instant at) {}
}
