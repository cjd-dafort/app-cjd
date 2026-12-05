package mr.cjd.site.cashbook.web.dto;

import java.util.Set;
import mr.cjd.site.cashbook.domain.Warning;

public record Decision(Integer version, Set<Warning> confirmedWarnings) {}
