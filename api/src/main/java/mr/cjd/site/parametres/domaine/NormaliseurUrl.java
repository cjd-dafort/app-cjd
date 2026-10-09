package mr.cjd.site.parametres.domaine;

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
class NormaliseurUrl implements NormaliseurValeur {

    static final String ERREUR = "Adresse web invalide";
    private static final int LONGUEUR_MAX = 300;
    private static final Pattern SCHEMA_EXPLICITE = Pattern.compile("^[a-zA-Z][a-zA-Z0-9+.-]*://.*");
    private static final Pattern SCHEMA_SANS_SLASHES =
            Pattern.compile("^(?i)(javascript|data|vbscript|mailto|tel|file|ftp|sms):.*");

    private static final Map<CleParametre, Reseau> RESEAUX = Map.of(
            CleParametre.FACEBOOK, new Reseau("Facebook", List.of("facebook.com", "fb.com", "fb.me", "fb.watch")),
            CleParametre.LINKEDIN, new Reseau("LinkedIn", List.of("linkedin.com", "lnkd.in")),
            CleParametre.YOUTUBE, new Reseau("YouTube", List.of("youtube.com", "youtu.be")));

    private record Reseau(String nom, List<String> domaines) {}

    @Override
    public TypeParametre type() {
        return TypeParametre.URL;
    }

    @Override
    public Resultat normaliser(CleParametre cle, String brut) {
        var texte = brut.strip();
        if (texte.length() > LONGUEUR_MAX || texte.chars().anyMatch(c -> Character.isWhitespace(c) || c < 32)) {
            return Resultat.refuse(ERREUR);
        }
        if (SCHEMA_SANS_SLASHES.matcher(texte).matches()) {
            return Resultat.refuse(ERREUR);
        }
        String avecSchema = SCHEMA_EXPLICITE.matcher(texte).matches() ? texte : "https://" + texte;
        URI uri;
        try {
            uri = new URI(avecSchema);
        } catch (URISyntaxException e) {
            return Resultat.refuse(ERREUR);
        }
        var schema = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        var hote = uri.getHost() == null ? null : uri.getHost().toLowerCase(Locale.ROOT);
        if (!(schema.equals("https") || schema.equals("http"))
                || hote == null
                || !hote.contains(".")
                || uri.getUserInfo() != null) {
            return Resultat.refuse(ERREUR);
        }
        // Tous les réseaux acceptés servent leurs pages en https, et le site ne rend en lien que les adresses https.
        if (schema.equals("http")) {
            avecSchema = "https" + avecSchema.substring(4);
        }
        var reseau = RESEAUX.get(cle);
        if (reseau != null && reseau.domaines().stream().noneMatch(d -> hote.equals(d) || hote.endsWith("." + d))) {
            return Resultat.valideAvecAvertissement(avecSchema, "Ce lien ne semble pas être une page " + reseau.nom());
        }
        return Resultat.valide(avecSchema);
    }
}
