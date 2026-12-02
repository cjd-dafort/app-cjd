package mr.cjd.site.cashbook.web.dto;

public record AccountPatch(String name, Boolean active, Long openingBalance, Integer version) {}
