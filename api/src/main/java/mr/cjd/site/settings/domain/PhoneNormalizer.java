package mr.cjd.site.settings.domain;

import mr.cjd.site.common.PhoneNumbers;
import org.springframework.stereotype.Component;

/**
 * Numéro mauritanien : 8 chiffres commençant par 2, 3 ou 4. Accepte espaces, tirets, points et l'indicatif
 * {@code +222} ; ne conserve que les 8 chiffres (R-08).
 */
@Component
public class PhoneNormalizer implements ValueNormalizer {

    static final String LENGTH_ERROR = PhoneNumbers.LENGTH_ERROR;
    static final String START_ERROR = PhoneNumbers.START_ERROR;

    @Override
    public SettingType type() {
        return SettingType.PHONE;
    }

    @Override
    public Result normalize(SettingKey key, String raw) {
        var result = PhoneNumbers.local(raw);
        return result.isError() ? Result.refused(result.error()) : Result.valid(result.value());
    }

    /** {@code 22334455} devient {@code 22 33 44 55} ; toute autre valeur est rendue telle quelle. */
    public static String group(String eightDigits) {
        return PhoneNumbers.group(eightDigits);
    }
}
