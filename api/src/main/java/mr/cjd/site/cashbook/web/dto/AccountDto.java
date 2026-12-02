package mr.cjd.site.cashbook.web.dto;

import java.util.UUID;
import mr.cjd.site.cashbook.domain.AccountService;
import mr.cjd.site.cashbook.domain.AccountType;

public record AccountDto(
        UUID id,
        String name,
        AccountType type,
        long openingBalance,
        long balance,
        boolean active,
        boolean hasTransactions,
        String settingsNumber,
        int version) {

    public static AccountDto of(AccountService.AccountView view) {
        var a = view.account();
        return new AccountDto(
                a.getId(),
                a.getName(),
                a.getType(),
                a.getOpeningBalance(),
                view.balance(),
                a.isActive(),
                view.hasTransactions(),
                view.settingsNumber(),
                a.getVersion());
    }
}
