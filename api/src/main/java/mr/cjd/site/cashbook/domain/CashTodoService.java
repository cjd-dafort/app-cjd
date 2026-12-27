package mr.cjd.site.cashbook.domain;

import java.util.Objects;
import java.util.Optional;
import mr.cjd.site.cashbook.api.CashTodoApi;
import mr.cjd.site.cashbook.infra.TransactionQueries;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Éléments « À faire » de la caisse : seules les dépenses passent par la validation (FR-003 de la SPEC 013). */
@Service
class CashTodoService implements CashTodoApi {

    private final TransactionQueries queries;

    private final MonthClosingService closings;
    private final CashCountService counts;

    CashTodoService(TransactionQueries queries, MonthClosingService closings, CashCountService counts) {
        this.queries = queries;
        this.closings = closings;
        this.counts = counts;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<MonthToClose> monthToClose() {
        var month = closings.overview().nextMonth();
        if (month == null) {
            return Optional.empty();
        }
        long gap = counts.list().stream()
                .map(CashCountService.AccountCount::last)
                .filter(Objects::nonNull)
                .mapToLong(CashCount::gap)
                .sum();
        return Optional.of(new MonthToClose(month.toString(), queries.countInMonth(month), gap));
    }

    @Override
    @Transactional(readOnly = true)
    public PendingExpenses pendingExpenses() {
        var pending = queries.pending();
        return new PendingExpenses(pending.count(), pending.amount());
    }

    @Override
    @Transactional(readOnly = true)
    public int rejectedCount() {
        return queries.rejectedCount();
    }
}
