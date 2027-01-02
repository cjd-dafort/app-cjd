package mr.cjd.site.cashbook.web.dto;

import java.time.LocalDate;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.TransactionStatus;
import mr.cjd.site.cashbook.domain.TransactionType;
import mr.cjd.site.cashbook.infra.TransactionQueries;

public record TransactionSummary(
        UUID id,
        TransactionType type,
        LocalDate date,
        long amount,
        long signedAmount,
        String label,
        String payee,
        String categoryName,
        String accountName,
        String targetAccountName,
        TransactionStatus status,
        boolean reversal,
        boolean hasReceipt,
        UUID receiptId,
        String createdBy,
        boolean canDecide,
        boolean decided,
        boolean datePending) {

    /**
     * {@code canDecide} : même règle que le détail (FR-005) — dépense en attente, administrateur autre que l'auteur ;
     * sert au panneau « À valider » (FR-018) sans exposer l'identifiant de l'auteur.
     */
    public static TransactionSummary of(TransactionQueries.Row row, String createdBy, boolean canDecide) {
        return new TransactionSummary(
                row.id(),
                row.type(),
                row.date(),
                row.amount(),
                row.signedAmount(),
                row.label(),
                row.payee(),
                row.categoryName(),
                row.accountName(),
                row.targetAccountName(),
                row.status(),
                row.reversal(),
                row.hasReceipt(),
                row.receiptId(),
                createdBy,
                canDecide,
                row.decidedBy() != null,
                row.datePending());
    }
}
