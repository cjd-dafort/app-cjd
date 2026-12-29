package mr.cjd.site.cashbook.web.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.TransactionService;
import mr.cjd.site.cashbook.domain.TransactionType;
import mr.cjd.site.cashbook.domain.Warning;

/** Saisie d'une opération ; le montant est lu en décimal pour refuser explicitement une valeur à virgule (US2-2). */
public record TransactionInput(
        TransactionType type,
        LocalDate date,
        BigDecimal amount,
        UUID accountId,
        UUID targetAccountId,
        UUID categoryId,
        String label,
        String payee,
        UUID receiptId,
        Set<Warning> confirmedWarnings,
        Integer version,
        BigDecimal fee,
        Boolean donorAnonymous,
        Boolean donorNamePublic) {

    public TransactionService.Input toInput() {
        return new TransactionService.Input(
                type,
                date,
                amount,
                accountId,
                targetAccountId,
                categoryId,
                label,
                payee,
                receiptId,
                confirmedWarnings,
                version,
                fee,
                donorAnonymous,
                donorNamePublic);
    }
}
