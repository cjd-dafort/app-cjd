package mr.cjd.site.settings.api;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Un paramètre tel que le voit le site : soit une {@code value} (avec sa forme {@code display} pour un
 * téléphone), soit un {@code placeholder} provisoire quand l'information manque.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record PublicValue(String value, String display, String placeholder) {

    public static PublicValue withValue(String value, String display) {
        return new PublicValue(value, display, null);
    }

    public static PublicValue placeholder(String placeholder) {
        return new PublicValue(null, null, placeholder);
    }
}
