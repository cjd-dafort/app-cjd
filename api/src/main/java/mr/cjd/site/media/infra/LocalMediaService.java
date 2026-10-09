package mr.cjd.site.media.infra;

import java.io.IOException;
import java.nio.file.Path;
import mr.cjd.site.common.SecurityCustomization;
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
 * {@code CJD_MEDIA_SERVE=true}. Le dossier {@code privateItem/} (originaux, aperçus complets) n'est jamais servi, comme avec
 * Caddy (R-04).
 */
@Configuration
@ConditionalOnProperty(name = "cjd.media.serve-locally", havingValue = "true")
class LocalMediaService implements WebMvcConfigurer, SecurityCustomization {

    private final Path root;
    private final String urlBase;

    LocalMediaService(@Value("${cjd.media.root}") String root, @Value("${cjd.media.url-base:/media}") String urlBase) {
        this.root = Path.of(root).toAbsolutePath().normalize();
        this.urlBase = urlBase;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler(urlBase + "/**")
                .addResourceLocations(root.toUri().toString())
                .setCacheControl(CacheControl.noCache())
                .resourceChain(true)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(String resourcePath, Resource slot) throws IOException {
                        // Insensible à la casse : sur un système de fichiers qui l'est (macOS, Windows), « PRIVE/ »
                        // désignerait le même dossier.
                        if (resourcePath.toLowerCase(java.util.Locale.ROOT).startsWith(ForbiddenStorageKey.PRIVATE)
                                || resourcePath.contains("..")) {
                            return null;
                        }
                        var file = slot.createRelative(resourcePath);
                        return file.exists() && file.isReadable() && file instanceof FileSystemResource
                                ? file
                                : super.getResource(resourcePath, slot);
                    }
                });
    }

    @Override
    public void customize(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth.requestMatchers(urlBase + "/**").permitAll());
    }

    /** Préfixe des fichiers privés (identique à {@code StorageKeys.PRIVATE_PREFIX}, sans dépendre du domaine). */
    private static final class ForbiddenStorageKey {
        static final String PRIVATE = "private/";
    }
}
