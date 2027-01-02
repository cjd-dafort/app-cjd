package mr.cjd.site.cashbook.web;

import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.cashbook.domain.CashCountService;
import mr.cjd.site.cashbook.domain.CashErrors;
import mr.cjd.site.cashbook.domain.MonthClosingService;
import mr.cjd.site.cashbook.domain.TransactionService;
import mr.cjd.site.cashbook.web.dto.ClosingDtos;
import mr.cjd.site.cashbook.web.dto.CountDtos;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Contrôle de caisse (ADMIN + TREASURER) et clôture du mois (ADMIN), SPEC 013.3. */
@RestController
@RequestMapping("/api/admin/cashbook")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class ClosingController {

    private final CashCountService counts;
    private final MonthClosingService closings;
    private final TransactionService transactions;

    ClosingController(CashCountService counts, MonthClosingService closings, TransactionService transactions) {
        this.counts = counts;
        this.closings = closings;
        this.transactions = transactions;
    }

    @GetMapping("/counts")
    List<CountDtos.AccountCount> counts() {
        return counts.list().stream().map(this::view).toList();
    }

    @PostMapping("/counts")
    @ResponseStatus(HttpStatus.CREATED)
    CountDtos.AccountCount count(@RequestBody CountDtos.CountInput input, @AuthenticationPrincipal CurrentUser actor) {
        return view(counts.record(input.accountId(), input.countedAmount(), input.theoreticalBalance(), actor.id()));
    }

    @GetMapping("/closings")
    ClosingDtos.Overview closings(@AuthenticationPrincipal CurrentUser actor) {
        return view(closings.overview(), actor);
    }

    @GetMapping("/closings/{month}/checks")
    ClosingDtos.Checks checks(@PathVariable String month) {
        var c = closings.checks(month(month));
        var f = c.figures();
        return new ClosingDtos.Checks(
                c.month().toString(),
                f.pendingCount(),
                c.cashAccounts(),
                c.countedAccounts(),
                c.countedOn(),
                f.expenseCount(),
                f.missingReceipts(),
                c.duesWithoutReceipt(),
                f.income(),
                f.expense(),
                f.balance(),
                c.accountCount(),
                f.operationCount(),
                c.datesPending());
    }

    @PostMapping("/closings/{month}")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    ClosingDtos.Overview close(@PathVariable String month, @AuthenticationPrincipal CurrentUser actor) {
        return view(closings.close(month(month), actor.id()), actor);
    }

    private CountDtos.AccountCount view(CashCountService.AccountCount c) {
        var last = c.last();
        return new CountDtos.AccountCount(
                c.account().getId(),
                c.account().getName(),
                c.balance(),
                c.pending().expenses(),
                c.pending().gap(),
                last == null
                        ? null
                        : new CountDtos.LastCount(last.getCountedAt(), name(last.getCountedBy()), last.gap()));
    }

    private ClosingDtos.Overview view(MonthClosingService.Overview o, CurrentUser actor) {
        var last = o.last();
        return new ClosingDtos.Overview(
                o.nextMonth() == null ? null : o.nextMonth().toString(),
                last == null
                        ? null
                        : new ClosingDtos.LastClosing(last.month().toString(), name(last.closedBy()), last.closedAt()),
                actor.admin());
    }

    private String name(UUID user) {
        return transactions.names(List.of(user)).get(user);
    }

    private static YearMonth month(String value) {
        try {
            var month = YearMonth.parse(value);
            if (month.getYear() >= 2000 && month.getYear() <= 2100) {
                return month;
            }
        } catch (DateTimeParseException e) {
            // même message que hors bornes
        }
        throw CashErrors.field("month", "Mois invalide (format attendu : 2026-09)");
    }
}
