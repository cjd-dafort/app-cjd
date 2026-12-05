package mr.cjd.site.cashbook.web.dto;

import mr.cjd.site.cashbook.domain.AccountType;

public record AccountInput(String name, AccountType type, Long openingBalance) {}
