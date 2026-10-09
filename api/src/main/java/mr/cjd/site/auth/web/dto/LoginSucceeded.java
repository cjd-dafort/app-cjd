package mr.cjd.site.auth.web.dto;

import mr.cjd.site.auth.domain.LinkConsumptionService.Destination;

public record LoginSucceeded(Me user, Destination destination) {}
