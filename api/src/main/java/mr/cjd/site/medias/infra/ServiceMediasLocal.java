package mr.cjd.site.medias.infra;

import java.io.IOException;
import java.nio.file.Path;
import mr.cjd.site.commun.PersonnalisationSecurite;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

/**
 * <b>Développement seulement</b> : en production Caddy sert {@code /media} directement (ADR-0003) ; en local il n'y a
 * pas de Caddy, donc l'API sert elle-même le volume pour que les aperçus s'affichent. Désactivé par défaut ; activé par
 * {@code CJD_MEDIAS_SERVIR=true}. Le dossier {@code prive/} (originaux, aperçus complets) n'est jamais servi, comme avec
 * Caddy (R-04).
 */
@Configuration
@ConditionalOnProperty(name = "cjd.medias.servir-localement", havingValue = "true")
class ServiceMediasLocal implements WebMvcConfigurer, PersonnalisationSecurite {

    private final Path racine;
    private final String urlBase;

    ServiceMediasLocal(
            @Value("${cjd.medias.racine}") String racine, @Value("${cjd.medias.url-base:/media}") String urlBase) {
        this.racine = Path.of(racine).toAbsolutePath().normalize();
        this.urlBase = urlBase;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registre) {
        registre.addResourceHandler(urlBase + "/**")
                .addResourceLocations(racine.toUri().toString())
                .setCacheControl(CacheControl.noCache())
                .resourceChain(true)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(String cheminRessource, Resource emplacement) throws IOException {
                        // Insensible à la casse : sur un système de fichiers qui l'est (macOS, Windows), « PRIVE/ »
                        // désignerait le même dossier.
                        if (cheminRessource.toLowerCase(java.util.Locale.ROOT).startsWith(ClesStockageInterdite.PRIVE)
                                || cheminRessource.contains("..")) {
                            return null;
                        }
                        var fichier = emplacement.createRelative(cheminRessource);
                        return fichier.exists() && fichier.isReadable() && fichier instanceof FileSystemResource
                                ? fichier
                                : super.getResource(cheminRessource, emplacement);
                    }
                });
    }

    @Override
    public void personnaliser(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(urlBase + "/**").permitAll());
    }

    /** Préfixe des fichiers privés (identique à {@code ClesStockage.PREFIXE_PRIVE}, sans dépendre du domaine). */
    private static final class ClesStockageInterdite {
        static final String PRIVE = "prive/";
    }
}
