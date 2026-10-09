package mr.cjd.site.medias.infra;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.List;
import mr.cjd.site.medias.api.CleStockee;
import mr.cjd.site.medias.api.StockageMedias;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Stockage V1 : un volume de fichiers servi sous {@code /media} par Caddy (ADR-0003). */
@Component
class StockageMediasFichiers implements StockageMedias {

    private final Path racine;
    private final String urlBase;

    StockageMediasFichiers(
            @Value("${cjd.medias.racine}") String racine, @Value("${cjd.medias.url-base:/media}") String urlBase) {
        this.racine = Path.of(racine).toAbsolutePath().normalize();
        this.urlBase = urlBase.endsWith("/") ? urlBase.substring(0, urlBase.length() - 1) : urlBase;
    }

    @Override
    public URI enregistrer(String cle, InputStream contenu, String typeMime) {
        var fichier = resoudre(cle);
        try {
            Files.createDirectories(fichier.getParent());
            // Écriture dans un fichier temporaire puis déplacement : un lecteur ne voit jamais un fichier tronqué.
            var temporaire = Files.createTempFile(fichier.getParent(), ".envoi-", ".tmp");
            try {
                Files.copy(contenu, temporaire, StandardCopyOption.REPLACE_EXISTING);
                Files.move(temporaire, fichier, StandardCopyOption.REPLACE_EXISTING);
            } finally {
                Files.deleteIfExists(temporaire);
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Impossible d'enregistrer le média " + cle, e);
        }
        return urlPublique(cle);
    }

    @Override
    public InputStream lire(String cle) {
        try {
            return Files.newInputStream(resoudre(cle));
        } catch (IOException e) {
            throw new UncheckedIOException("Impossible de lire le média " + cle, e);
        }
    }

    @Override
    public void supprimer(String cle) {
        try {
            Files.deleteIfExists(resoudre(cle));
        } catch (IOException e) {
            throw new UncheckedIOException("Impossible de supprimer le média " + cle, e);
        }
    }

    @Override
    public URI urlPublique(String cle) {
        resoudre(cle);
        return URI.create(urlBase + "/" + cle);
    }

    @Override
    public List<CleStockee> lister(String prefixe) {
        if (prefixe == null || prefixe.contains("..") || prefixe.contains("\\") || prefixe.startsWith("/")) {
            throw new IllegalArgumentException("Préfixe de média invalide : " + prefixe);
        }
        try (var parcours = Files.walk(racine)) {
            return parcours.filter(Files::isRegularFile)
                    .filter(f -> !f.getFileName().toString().startsWith(".envoi-")) // écriture en cours
                    .map(f -> racine.relativize(f).toString().replace('\\', '/'))
                    .filter(cle -> cle.startsWith(prefixe))
                    .sorted()
                    .map(cle -> new CleStockee(cle, dateDe(racine.resolve(cle))))
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException("Impossible de lister les médias", e);
        }
    }

    private static Instant dateDe(Path fichier) {
        try {
            return Files.getLastModifiedTime(fichier).toInstant();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Refuse toute clé qui sortirait de la racine (« .. », chemin absolu, séparateur Windows, octet nul). */
    private Path resoudre(String cle) {
        if (cle == null
                || cle.isBlank()
                || cle.startsWith("/")
                || cle.contains("\\")
                || cle.contains("\0")
                || cle.contains("..")) {
            throw new IllegalArgumentException("Clé de média invalide : " + cle);
        }
        var fichier = racine.resolve(cle).normalize();
        if (!fichier.startsWith(racine) || fichier.equals(racine)) {
            throw new IllegalArgumentException("Clé de média invalide : " + cle);
        }
        return fichier;
    }
}
