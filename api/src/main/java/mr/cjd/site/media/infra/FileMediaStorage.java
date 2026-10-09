package mr.cjd.site.media.infra;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.List;
import mr.cjd.site.media.api.MediaStorage;
import mr.cjd.site.media.api.StoredKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Stockage V1 : un volume de fichiers servi sous {@code /media} par Caddy (ADR-0003). */
@Component
class FileMediaStorage implements MediaStorage {

    private final Path root;
    private final String urlBase;

    FileMediaStorage(@Value("${cjd.media.root}") String root, @Value("${cjd.media.url-base:/media}") String urlBase) {
        this.root = Path.of(root).toAbsolutePath().normalize();
        this.urlBase = urlBase.endsWith("/") ? urlBase.substring(0, urlBase.length() - 1) : urlBase;
    }

    @Override
    public URI save(String key, InputStream content, String typeMime) {
        var file = resolve(key);
        try {
            Files.createDirectories(file.getParent());
            // Écriture dans un fichier temporaire puis déplacement : un lecteur ne voit jamais un fichier tronqué.
            var temporary = Files.createTempFile(file.getParent(), ".envoi-", ".tmp");
            try {
                Files.copy(content, temporary, StandardCopyOption.REPLACE_EXISTING);
                Files.move(temporary, file, StandardCopyOption.REPLACE_EXISTING);
            } finally {
                Files.deleteIfExists(temporary);
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Impossible d'enregistrer le média " + key, e);
        }
        return urlPublic(key);
    }

    @Override
    public InputStream read(String key) {
        try {
            return Files.newInputStream(resolve(key));
        } catch (IOException e) {
            throw new UncheckedIOException("Impossible de lire le média " + key, e);
        }
    }

    @Override
    public void delete(String key) {
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException e) {
            throw new UncheckedIOException("Impossible de supprimer le média " + key, e);
        }
    }

    @Override
    public URI urlPublic(String key) {
        resolve(key);
        return URI.create(urlBase + "/" + key);
    }

    @Override
    public List<StoredKey> list(String prefix) {
        if (prefix == null || prefix.contains("..") || prefix.contains("\\") || prefix.startsWith("/")) {
            throw new IllegalArgumentException("Préfixe de média invalide : " + prefix);
        }
        try (var walk = Files.walk(root)) {
            return walk.filter(Files::isRegularFile)
                    .filter(f -> !f.getFileName().toString().startsWith(".envoi-")) // écriture en cours
                    .map(f -> root.relativize(f).toString().replace('\\', '/'))
                    .filter(key -> key.startsWith(prefix))
                    .sorted()
                    .map(key -> new StoredKey(key, dateDe(root.resolve(key))))
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException("Impossible de lister les médias", e);
        }
    }

    private static Instant dateDe(Path file) {
        try {
            return Files.getLastModifiedTime(file).toInstant();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Refuse toute clé qui sortirait de la racine (« .. », chemin absolu, séparateur Windows, octet nul). */
    private Path resolve(String key) {
        if (key == null
                || key.isBlank()
                || key.startsWith("/")
                || key.contains("\\")
                || key.contains("\0")
                || key.contains("..")) {
            throw new IllegalArgumentException("Clé de média invalide : " + key);
        }
        var file = root.resolve(key).normalize();
        if (!file.startsWith(root) || file.equals(root)) {
            throw new IllegalArgumentException("Clé de média invalide : " + key);
        }
        return file;
    }
}
