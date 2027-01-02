package mr.cjd.site.cashbook.domain;

import java.time.LocalDate;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.cashbook.api.DueIncomes;
import mr.cjd.site.cashbook.infra.CashAccountRepository;
import mr.cjd.site.cashbook.infra.CashTransactionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Implémentation de {@link DueIncomes} : toujours dans la transaction de l'appelant (atomicité, FR-004). */
@Service
class DueIncomesService implements DueIncomes {

    private final TransactionService transactions;
    private final CashTransactionRepository repository;
    private final CashAccountRepository accounts;

    DueIncomesService(
            TransactionService transactions, CashTransactionRepository repository, CashAccountRepository accounts) {
        this.transactions = transactions;
        this.repository = repository;
        this.accounts = accounts;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public UUID record(UUID accountId, LocalDate date, long amount, String label, UUID author) {
        return transactions.recordDue(accountId, date, amount, label, author).getId();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void cancel(UUID transactionId, String reason, UUID author) {
        transactions.cancelDue(transactionId, reason, author);
    }

    @Override
    @Transactional(readOnly = true)
    public String accountName(UUID transactionId) {
        var transaction = repository.findById(transactionId).orElseThrow();
        return accounts.findById(transaction.getAccountId()).orElseThrow().getName();
    }

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> cancelled(Collection<UUID> transactionIds) {
        if (transactionIds.isEmpty()) {
            return Set.of();
        }
        return repository.findAllById(transactionIds).stream()
                .filter(t -> t.getStatus() == TransactionStatus.CANCELLED)
                .map(CashTransaction::getId)
                .collect(Collectors.toSet());
    }

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> awaitingDate(Collection<UUID> transactionIds) {
        if (transactionIds.isEmpty()) {
            return Set.of();
        }
        return repository.findAllById(transactionIds).stream()
                .filter(CashTransaction::awaitsDate)
                .map(CashTransaction::getId)
                .collect(Collectors.toSet());
    }
}
