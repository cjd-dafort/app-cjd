package mr.cjd.site.cashbook.domain;

import java.math.BigDecimal;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.infra.CashAccountRepository;
import mr.cjd.site.cashbook.infra.CashCountRepository;
import mr.cjd.site.cashbook.infra.ClosingQueries;
import mr.cjd.site.cashbook.infra.TransactionQueries;
import mr.cjd.site.common.ActivityPerformed;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Contrôle de caisse sur les comptes Espèces (SPEC 013.3, US1). */
@Service
public class CashCountService {

    private final CashAccountRepository accounts;
    private final CashCountRepository counts;
    private final TransactionService transactions;
    private final TransactionQueries queries;
    private final ClosingQueries closings;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    CashCountService(
            CashAccountRepository accounts,
            CashCountRepository counts,
            TransactionService transactions,
            TransactionQueries queries,
            ClosingQueries closings,
            ApplicationEventPublisher events,
            Clock clock) {
        this.accounts = accounts;
        this.counts = counts;
        this.transactions = transactions;
        this.queries = queries;
        this.closings = closings;
        this.events = events;
        this.clock = clock;
    }

    /** Un compte Espèces à compter ; {@code last} est nul s'il n'a jamais été compté. */
    public record AccountCount(
            CashAccount account, long balance, ClosingQueries.AccountPending pending, CashCount last) {}

    @Transactional(readOnly = true)
    public List<AccountCount> list() {
        var balances = queries.balances();
        return accounts.findAllByOrderByCreatedAtAsc().stream()
                .filter(CashCountService::countable)
                .map(a -> view(a, balances.getOrDefault(a.getId(), 0L)))
                .toList();
    }

    /** {@code seenBalance} : solde affiché pendant le comptage ; s'il a changé, l'écart saisi serait faux. */
    @Transactional
    public AccountCount record(UUID accountId, BigDecimal countedAmount, Long seenBalance, UUID author) {
        long counted = counted(countedAmount);
        if (accountId == null) {
            throw CashErrors.field("accountId", "Choisissez un compte");
        }
        // Même ordre de verrous qu'une saisie (clôture puis compte) : pas d'interblocage.
        closings.lockForEntry();
        var account = accounts.lock(accountId).orElseThrow(() -> CashErrors.notFound("Compte"));
        if (!countable(account)) {
            throw CashErrors.field("accountId", "Seul un compte Espèces actif se contrôle");
        }
        long balance = queries.balance(accountId);
        if (seenBalance == null || seenBalance != balance) {
            throw CashErrors.conflict(
                    "Le solde a changé pendant le comptage. Rechargez la page puis vérifiez l'écart.");
        }
        long gap = counted - balance;
        UUID transactionId = null;
        if (gap != 0) {
            if (closings.pending(accountId).gap()) {
                throw CashErrors.conflict(
                        "Un écart de caisse attend déjà une validation sur ce compte : faites-le valider ou refuser.");
            }
            transactionId = transactions.recordCountGap(accountId, gap, author).getId();
        }
        counts.saveAndFlush(new CashCount(accountId, balance, counted, transactionId, author, clock.instant()));
        events.publishEvent(new ActivityPerformed(
                author,
                "cash.count.recorded",
                AccountService.TYPE,
                accountId.toString(),
                "Contrôle de caisse " + account.getName() + " : " + counted + " MRU comptés, "
                        + (gap == 0 ? "sans écart" : "écart de " + gap + " MRU"),
                clock.instant()));
        return view(account, balance);
    }

    private AccountCount view(CashAccount account, long balance) {
        return new AccountCount(
                account,
                balance,
                closings.pending(account.getId()),
                counts.findFirstByAccountIdOrderByCountedAtDesc(account.getId()).orElse(null));
    }

    static boolean countable(CashAccount account) {
        return account.isActive() && account.getType() == AccountType.CASH;
    }

    private static long counted(BigDecimal amount) {
        try {
            if (amount != null && amount.signum() >= 0) {
                return amount.longValueExact();
            }
        } catch (ArithmeticException e) {
            // décimales ou nombre trop grand : même message
        }
        throw CashErrors.field("countedAmount", "Le montant compté doit être un nombre entier de MRU, 0 ou plus");
    }
}
