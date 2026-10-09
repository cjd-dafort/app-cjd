package mr.cjd.site.settings.domain;

import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/** Adresse e-mail : minuscules, 254 caractères au plus, forme {@code local@domain.tld} (R-08). */
@Component
class EmailNormalizer implements ValueNormalizer {

    static final String ERROR = "Adresse e-mail invalide";
    private static final Pattern SHAPE = Pattern.compile(
            "^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$");

    @Override
    public SettingType type() {
        return SettingType.EMAIL;
    }

    @Override
    public Result normalize(SettingKey key, String raw) {
        var text = raw.strip().toLowerCase(Locale.ROOT);
        var local = text.indexOf('@');
        if (text.length() > 254
                || !SHAPE.matcher(text).matches()
                || text.contains("..")
                || (local > 64)
                || text.startsWith(".")
                || text.substring(0, Math.max(local, 0)).endsWith(".")) {
            return Result.refused(ERROR);
        }
        return Result.valid(text);
    }
}
