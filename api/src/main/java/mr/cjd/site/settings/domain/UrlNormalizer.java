package mr.cjd.site.settings.domain;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * Adresse web d'un réseau social. Complète {@code https://} si le schéma manque, refuse tout schéma autre que
 * {@code http} et {@code https} (jamais de {@code javascript:}), et avertit — sans bloquer — si le domaine n'est pas
 * celui du réseau attendu (R-08).
 */
@Component
class UrlNormalizer implements ValueNormalizer {

    static final String ERROR = "Adresse web invalide";
    private static final int LENGTH_MAX = 300;
    private static final Pattern EXPLICIT_SCHEME = Pattern.compile("^[a-zA-Z][a-zA-Z0-9+.-]*://.*");
    private static final Pattern SCHEME_WITHOUT_SLASHES =
            Pattern.compile("^(?i)(javascript|data|vbscript|mailto|tel|file|ftp|sms):.*");

    private static final Map<SettingKey, Network> SOCIAL = Map.of(
            SettingKey.FACEBOOK, new Network("Facebook", List.of("facebook.com", "fb.com", "fb.me", "fb.watch")),
            SettingKey.LINKEDIN, new Network("LinkedIn", List.of("linkedin.com", "lnkd.in")),
            SettingKey.YOUTUBE, new Network("YouTube", List.of("youtube.com", "youtu.be")));

    private record Network(String name, List<String> domains) {}

    @Override
    public SettingType type() {
        return SettingType.URL;
    }

    @Override
    public Result normalize(SettingKey key, String raw) {
        var text = raw.strip();
        if (text.length() > LENGTH_MAX || text.chars().anyMatch(c -> Character.isWhitespace(c) || c < 32)) {
            return Result.refused(ERROR);
        }
        if (SCHEME_WITHOUT_SLASHES.matcher(text).matches()) {
            return Result.refused(ERROR);
        }
        String withSchema = EXPLICIT_SCHEME.matcher(text).matches() ? text : "https://" + text;
        URI uri;
        try {
            uri = new URI(withSchema);
        } catch (URISyntaxException e) {
            return Result.refused(ERROR);
        }
        var schema = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        var host = uri.getHost() == null ? null : uri.getHost().toLowerCase(Locale.ROOT);
        if (!(schema.equals("https") || schema.equals("http"))
                || host == null
                || !host.contains(".")
                || uri.getUserInfo() != null) {
            return Result.refused(ERROR);
        }
        // Tous les réseaux acceptés servent leurs pages en https, et le site ne rend en lien que les adresses https.
        if (schema.equals("http")) {
            withSchema = "https" + withSchema.substring(4);
        }
        var network = SOCIAL.get(key);
        if (network != null && network.domains().stream().noneMatch(d -> host.equals(d) || host.endsWith("." + d))) {
            return Result.validWithWarning(withSchema, "Ce lien ne semble pas être une page " + network.name());
        }
        return Result.valid(withSchema);
    }
}
