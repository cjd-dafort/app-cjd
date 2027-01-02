package mr.cjd.site.cashbook.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
import mr.cjd.site.cashbook.api.DueReceiptChecks;
import mr.cjd.site.cashbook.infra.CashAccountRepository;
import mr.cjd.site.cashbook.infra.ClosingQueries;
import mr.cjd.site.common.ActivityPerformed;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Clôture du mois (SPEC 013.3, US2) : vérifications, totaux et fermeture, mois après mois. */
@Service
public class MonthClosingService {

    static final String TYPE = "CASH_MONTH_CLOSING";
    private static final DateTimeFormatter MONTH = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.FRENCH);

    private final ClosingQueries queries;
    private final CashAccountRepository accounts;
    private final CashCountService counts;
    private final List<DueReceiptChecks> dueReceipts;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    MonthClosingService(
            ClosingQueries queries,
            CashAccountRepository accounts,
            CashCountService counts,
            List<DueReceiptChecks> dueReceipts,
            ApplicationEventPublisher events,
            Clock clock) {
        this.queries = queries;
        this.accounts = accounts;
        this.counts = counts;
        this.dueReceipts = dueReceipts;
        this.events = events;
        this.clock = clock;
    }

    /** {@code nextMonth} : mois terminé à clôturer, nul s'il n'y en a pas ; {@code last} nul avant la première clôture. */
    public record Overview(YearMonth nextMonth, ClosingQueries.Closing last) {}

    @Transactional(readOnly = true)
    public Overview overview() {
        return new Overview(nextMonth(), queries.last().orElse(null));
    }

    /**
     * Vérifications d'un mois. {@code countedAccounts} : comptes Espèces contrôlés depuis le début du mois ;
     * {@code countedOn} : le moins récent de ces contrôles, nul tant qu'un compte manque.
     */
    public record Checks(
            YearMonth month,
            ClosingQueries.Figures figures,
            int cashAccounts,
            int countedAccounts,
            LocalDate countedOn,
            int duesWithoutReceipt,
            int accountCount,
            int datesPending) {}

    @Transactional(readOnly = true)
    public Checks checks(YearMonth month) {
        var cash = counts.list();
        var dates = cash.stream()
                .map(CashCountService.AccountCount::last)
                .filter(Objects::nonNull)
                .map(c -> LocalDate.ofInstant(c.getCountedAt(), clock.getZone()))
                .filter(d -> !d.isBefore(month.atDay(1)))
                .sorted()
                .toList();
        var dues = queries.dues(month);
        return new Checks(
                month,
                queries.figures(month),
                cash.size(),
                dates.size(),
                dates.isEmpty() || dates.size() < cash.size() ? null : dates.getFirst(),
                dueReceipts.stream().mapToInt(c -> c.withoutReceipt(dues)).sum(),
                (int) accounts.findAll().stream().filter(CashAccount::isActive).count(),
                queries.datesPending());
    }

    @Transactional
    public Overview close(YearMonth month, UUID admin) {
        queries.lockForClosing();
        var last = queries.last().orElse(null);
        if (last != null && !month.isAfter(last.month())) {
            throw CashErrors.conflict("Ce mois est déjà clôturé.");
        }
        if (!month.isBefore(YearMonth.now(clock))) {
            throw CashErrors.conflict("Un mois se clôture une fois terminé.");
        }
        var next = nextMonth();
        if (!month.equals(next)) {
            throw CashErrors.conflict(
                    next == null
                            ? "Aucun mois à clôturer."
                            : "Clôturez d'abord " + MONTH.format(next) + " : les mois se clôturent dans l'ordre.");
        }
        // Une vraie date ne pourrait plus entrer dans un mois clôturé (SPEC 038, FR-026).
        int datesPending = queries.datesPending();
        if (datesPending > 0) {
            throw CashErrors.conflict(
                            datesPending == 1
                                    ? "1 versement repris attend sa date : confirmez-la avant de clôturer."
                                    : datesPending
                                            + " versements repris attendent leur date : confirmez-les avant de clôturer.")
                    .with("code", "DATES_PENDING")
                    .with("count", datesPending);
        }
        queries.insert(month, queries.figures(month), admin, clock.instant());
        events.publishEvent(new ActivityPerformed(
                admin,
                "cash.month.closed",
                TYPE,
                month.toString(),
                "Mois clôturé : " + MONTH.format(month),
                clock.instant()));
        return overview();
    }

    private YearMonth nextMonth() {
        return queries.last()
                .map(c -> c.month().plusMonths(1))
                .or(queries::firstTransactionMonth)
                .filter(m -> m.isBefore(YearMonth.now(clock)))
                .orElse(null);
    }
}
