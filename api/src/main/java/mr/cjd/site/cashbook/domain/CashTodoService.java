package mr.cjd.site.cashbook.domain;

import java.time.Clock;
import java.time.LocalDate;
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
    private final Clock clock;

    CashTodoService(TransactionQueries queries, MonthClosingService closings, CashCountService counts, Clock clock) {
        this.clock = clock;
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
        // Écart connu seulement si chaque caisse a été comptée pour ce mois ; les écarts opposés ne s'annulent pas.
        var cash = counts.list();
        var counted = cash.stream()
                .map(CashCountService.AccountCount::last)
                .filter(Objects::nonNull)
                .filter(c ->
                        !LocalDate.ofInstant(c.getCountedAt(), clock.getZone()).isBefore(month.atDay(1)))
                .toList();
        Long gap = cash.isEmpty() || counted.size() < cash.size()
                ? null
                : counted.stream().mapToLong(c -> Math.abs(c.gap())).sum();
        return Optional.of(new MonthToClose(month.toString(), queries.countInMonth(month), gap));
    }

    @Override
    @Transactional(readOnly = true)
    public PendingExpenses pendingExpenses() {
        var pending = queries.pending();
        return new PendingExpenses(pending.count(), pending.amount(), queries.pendingAuthors());
    }

    @Override
    @Transactional(readOnly = true)
    public int rejectedCount() {
        return queries.rejectedCount();
    }
}
