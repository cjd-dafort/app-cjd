package mr.cjd.site.messages.web.dto;

import java.util.List;
import java.util.UUID;

/** Messages désignés par une action groupée ou un export. */
public record Ids(List<UUID> ids) {}
