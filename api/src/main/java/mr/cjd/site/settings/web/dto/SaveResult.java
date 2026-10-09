package mr.cjd.site.settings.web.dto;

import java.util.List;

public record SaveResult(List<AdminSetting> settings, int fieldsToComplete, List<WarningDto> warnings) {

    public record WarningDto(String field, String message) {}
}
