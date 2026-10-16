package mr.cjd.site.settings.web.dto;

import java.util.List;

public record AdminSettings(List<AdminGroup> groups, int fieldsToComplete) {}
