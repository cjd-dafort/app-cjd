package mr.cjd.site.settings.domain;

import org.springframework.stereotype.Component;

/** Texte libre : espaces de bord retirés, longueur limitée (200 caractères, 300 pour le siège). */
@Component
class TextNormalizer implements ValueNormalizer {

    @Override
    public SettingType type() {
        return SettingType.TEXT;
    }

    @Override
    public Result normalize(SettingKey key, String raw) {
        var text = raw.strip();
        if (text.chars().anyMatch(Character::isISOControl)) {
            return Result.refused("Le texte contient des caractères non autorisés");
        }
        var maximum = maxLength(key);
        if (text.length() > maximum) {
            return Result.refused("Texte trop long (" + maximum + " caractères maximum)");
        }
        return Result.valid(text);
    }

    static int maxLength(SettingKey key) {
        return key == SettingKey.HEADQUARTERS_FR || key == SettingKey.HEADQUARTERS_AR ? 300 : 200;
    }
}
