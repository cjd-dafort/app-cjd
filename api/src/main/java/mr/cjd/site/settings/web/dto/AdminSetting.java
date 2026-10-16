package mr.cjd.site.settings.web.dto;

import java.time.Instant;
import mr.cjd.site.settings.domain.SettingType;

/** Un paramètre pour l'écran d'administration (contrat : contracts/parametres-api.yaml). */
public record AdminSetting(
        String key,
        SettingType type,
        boolean required,
        boolean sensitive,
        String value,
        String display,
        String placeholder,
        boolean toComplete,
        String updatedBy,
        Instant updatedAt) {}
