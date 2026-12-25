package mr.cjd.site.team.domain;

import java.net.URI;
import java.util.List;
import java.util.Locale;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.InputNormalizer;
import org.springframework.http.HttpStatus;

/** Règles de saisie du bureau, des partenaires et des publics (data-model.md). Les erreurs sont groupées par champ. */
public final class TeamValidation {

    public static final int NAME_MAX = 80;
    public static final int ROLE_MAX = 80;
    public static final int LINK_MAX = 300;
    public static final int TITLE_MAX = 80;
    public static final int TEXT_MAX = 300;

    public static final String FORBIDDEN = "Ce texte contient des caractères interdits";
    public static final String NAME_REQUIRED = "Le nom est obligatoire";
    public static final String ROLE_REQUIRED = "La fonction est obligatoire";
    public static final String LOGO_REQUIRED = "Choisissez un logo";
    public static final String LINK_INVALID = "Le lien doit être une adresse http ou https valide";

    public static final String REGISTRY_MEMBER_UNKNOWN = "Cette fiche n'existe plus dans le registre";

    private TeamValidation() {}

    /** Accumule les erreurs d'une saisie ; {@link #raise()} les lève toutes d'un coup (422), rien n'est enregistré. */
    public static final class Errors {
        private final java.util.ArrayList<FieldError> list = new java.util.ArrayList<>();

        public void add(String field, String message) {
            list.add(new FieldError(field, message));
        }

        public void addAll(List<FieldError> more) {
            list.addAll(more);
        }

        public boolean empty() {
            return list.isEmpty();
        }

        public void raise() {
            if (!list.isEmpty()) {
                throw new ApiError(
                        HttpStatus.UNPROCESSABLE_CONTENT,
                        "Saisie invalide",
                        "Certains champs sont invalides ; rien n'a été enregistré.",
                        null,
                        List.copyOf(list));
            }
        }
    }

    /** Texte nettoyé (NFC, espaces, vide → {@code null}) ; refuse les caractères interdits et les textes trop longs. */
    public static String text(String field, String raw, int max, Errors errors) {
        var result = InputNormalizer.normalize(raw);
        if (result.forbidden()) {
            errors.add(field, FORBIDDEN);
            return null;
        }
        if (InputNormalizer.length(result.value()) > max) {
            errors.add(field, max + " caractères au maximum");
            return result.value();
        }
        return result.value();
    }

    /** Texte obligatoire : comme {@link #text} avec une erreur quand il est vide. */
    public static String required(String field, String raw, int max, String message, Errors errors) {
        int before = errors.list.size();
        var value = text(field, raw, max, errors);
        if (value == null && errors.list.size() == before) {
            errors.add(field, message);
        }
        return value;
    }

    /** Lien facultatif : adresse absolue {@code http} ou {@code https} avec hôte, sans identifiants (R-05). */
    public static String link(String field, String raw, Errors errors) {
        var value = text(field, raw, LINK_MAX, errors);
        if (value == null) {
            return null;
        }
        try {
            var uri = new URI(value);
            var scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            boolean valid = (scheme.equals("http") || scheme.equals("https"))
                    && uri.getHost() != null
                    && uri.getUserInfo() == null
                    && !value.contains(" ");
            if (!valid) {
                errors.add(field, LINK_INVALID);
                return null;
            }
        } catch (java.net.URISyntaxException e) {
            errors.add(field, LINK_INVALID);
            return null;
        }
        return value;
    }
}
