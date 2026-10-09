package mr.cjd.site.settings.web.dto;

import java.util.List;
import mr.cjd.site.settings.domain.SettingGroup;

public record AdminGroup(SettingGroup group, List<AdminSetting> settings) {}
