package mr.cjd.site.messages.domain;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.InputNormalizer;
import mr.cjd.site.common.Language;
import org.springframework.http.HttpStatus;

/**
 * Règles de saisie du formulaire de contact (spec FR-001, R-03) : nom 2 à 80 caractères, contact e-mail ou
 * téléphone (normalisé), profil parmi six, message 10 à 2 000 caractères, langue du site. Texte brut ; caractères de
 * contrôle et d'inversion du sens d'écriture refusés. Toutes les erreurs sont levées d'un coup (422), chacune avec son
 * champ : rien n'est enregistré.
 */
public final class MessageValidation {

    public static final int NAME_MIN = 2;
    public static final int NAME_MAX = 80;
    public static final int TEXT_MIN = 10;
    public static final int TEXT_MAX = 2000;
    public static final int NOTE_MAX = 2000;
    public static final int CONTACT_MAX = 254;

    public static final String REQUIRED = "Ce champ est obligatoire";
    public static final String FORBIDDEN = "Ce texte contient des caractères interdits";

    private static final Pattern EMAIL = Pattern.compile("^[A-Za-z0-9._%+\\-]+@[A-Za-z0-9\\-]+(\\.[A-Za-z0-9\\-]+)+$");
    private static final Pattern PHONE_CHARACTERS = Pattern.compile("[ .\\-()\\u00A0]");
    private static final Pattern LOCAL_PHONE = Pattern.compile("^\\d{8}$");
    private static final Pattern INTERNATIONAL_PHONE = Pattern.compile("^\\+\\d{8,15}$");

    private MessageValidation() {}

    /** Saisie brute, telle que reçue du site. */
    public record Raw(String name, String contact, String profile, String text, String language) {}

    /** Saisie nettoyée et validée. */
    public record Clean(
            String name, String contact, ContactType contactType, Profile profile, String text, Language language) {}

    public static Clean clean(Raw raw) {
        var errors = new ArrayList<FieldError>();
        var name = single("name", raw.name(), errors);
        if (name != null && (InputNormalizer.length(name) < NAME_MIN || InputNormalizer.length(name) > NAME_MAX)) {
            errors.add(new FieldError("name", "Entre " + NAME_MIN + " et " + NAME_MAX + " caractères"));
        }
        var contactText = single("contact", raw.contact(), errors);
        String contact = null;
        ContactType type = null;
        if (contactText != null) {
            if (contactText.contains("@")) {
                contact = email(contactText);
                type = ContactType.EMAIL;
            } else {
                contact = phone(contactText);
                type = ContactType.PHONE;
            }
            if (contact == null) {
                errors.add(new FieldError("contact", "Indiquez une adresse e-mail ou un numéro de téléphone valide"));
            }
        }
        var profile = profile(raw.profile(), errors);
        var text = multiline("text", raw.text(), errors);
        if (text != null && (InputNormalizer.length(text) < TEXT_MIN || InputNormalizer.length(text) > TEXT_MAX)) {
            errors.add(new FieldError("text", "Entre " + TEXT_MIN + " et " + TEXT_MAX + " caractères"));
        }
        var language = language(raw.language(), errors);
        if (!errors.isEmpty()) {
            throw invalid(errors);
        }
        return new Clean(name, contact, type, profile, text, language);
    }

    /** Note interne : texte brut sur plusieurs lignes, 2 000 caractères au plus ; vide → {@code null}. */
    public static String note(String raw) {
        var errors = new ArrayList<FieldError>();
        var note = multiline("note", raw, errors);
        if (note != null && InputNormalizer.length(note) > NOTE_MAX) {
            errors.add(new FieldError("note", NOTE_MAX + " caractères au maximum"));
        }
        if (!errors.isEmpty()) {
            throw invalid(errors);
        }
        return note;
    }

    /** Nom + texte en minuscules, sans accents : ce que la recherche compare (R-09). */
    public static String searchText(String name, String text) {
        return fold(name + " " + text);
    }

    /** Terme de recherche replié comme {@link #searchText} ; échappe les jokers de {@code LIKE}. */
    public static String searchTerm(String term) {
        return fold(term).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static String fold(String text) {
        var decomposed = Normalizer.normalize(text, Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT);
    }

    private static String email(String text) {
        var lower = text.toLowerCase(Locale.ROOT);
        return lower.length() <= CONTACT_MAX && EMAIL.matcher(lower).matches() ? lower : null;
    }

    private static String phone(String text) {
        var number = PHONE_CHARACTERS.matcher(asciiDigits(text)).replaceAll("");
        if (number.startsWith("00")) {
            number = "+" + number.substring(2);
        }
        if (LOCAL_PHONE.matcher(number).matches()) {
            return "+222" + number;
        }
        return INTERNATIONAL_PHONE.matcher(number).matches() ? number : null;
    }

    /** Chiffres arabes (٠-٩, ۰-۹) ramenés à 0-9 : les claviers arabes les produisent. */
    private static String asciiDigits(String text) {
        var result = new StringBuilder(text.length());
        text.codePoints().forEach(c -> {
            if (Character.getType(c) == Character.DECIMAL_DIGIT_NUMBER) {
                result.append(Character.digit(c, 10));
            } else {
                result.appendCodePoint(c);
            }
        });
        return result.toString();
    }

    private static Profile profile(String raw, List<FieldError> errors) {
        if (raw == null || raw.isBlank()) {
            errors.add(new FieldError("profile", REQUIRED));
            return null;
        }
        try {
            return Profile.valueOf(raw.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            errors.add(new FieldError("profile", "Choisissez dans la liste"));
            return null;
        }
    }

    private static Language language(String raw, List<FieldError> errors) {
        if (raw != null) {
            for (var language : Language.values()) {
                if (language.name().equalsIgnoreCase(raw.strip())) {
                    return language;
                }
            }
        }
        errors.add(new FieldError("language", "La langue doit être FR ou AR"));
        return null;
    }

    private static String single(String field, String raw, List<FieldError> errors) {
        var result = InputNormalizer.normalize(raw);
        return checked(field, result, errors);
    }

    private static String multiline(String field, String raw, List<FieldError> errors) {
        var result = InputNormalizer.normalizeMultiline(raw);
        return checked(field, result, errors);
    }

    private static String checked(String field, InputNormalizer.Result result, List<FieldError> errors) {
        if (result.forbidden()) {
            errors.add(new FieldError(field, FORBIDDEN));
            return null;
        }
        if (result.value() == null && !"note".equals(field)) {
            errors.add(new FieldError(field, REQUIRED));
        }
        return result.value();
    }

    private static ApiError invalid(List<FieldError> errors) {
        return new ApiError(
                HttpStatus.UNPROCESSABLE_CONTENT,
                "Saisie invalide",
                "Certains champs sont invalides ; rien n'a été envoyé.",
                null,
                List.copyOf(errors));
    }
}
