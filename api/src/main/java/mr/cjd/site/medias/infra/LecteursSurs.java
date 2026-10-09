package mr.cjd.site.medias.infra;

import java.util.ArrayList;
import javax.imageio.spi.IIORegistry;
import javax.imageio.spi.ImageReaderSpi;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Désenregistre le <b>lecteur</b> WebP natif de {@code webp-imageio} (revue sécurité B1). Cette bibliothèque embarque une
 * libwebp de 2020, vulnérable à CVE-2023-4863 (débordement de tas à la construction des tables de Huffman) : décoder
 * avec elle un fichier envoyé par un utilisateur donnerait une exécution de code dans le processus de l'API. Les WebP
 * reçus sont lus par le lecteur en Java pur de TwelveMonkeys ; la bibliothèque native ne sert plus qu'à <b>écrire</b> du
 * WebP à partir de pixels déjà décodés.
 *
 * <p>À appeler avant tout décodage (bloc statique des classes qui lisent des images) ; sans effet répété.
 */
final class LecteursSurs {

    private static final Logger JOURNAL = LoggerFactory.getLogger(LecteursSurs.class);
    private static final String PAQUET_NATIF = "com.luciad.imageio.webp.";

    static {
        retirerLeLecteurNatif();
    }

    private LecteursSurs() {}

    /** Force le chargement de la classe (et donc le retrait du lecteur natif). */
    static void garantir() {
        // Le travail est fait par le bloc statique.
    }

    private static void retirerLeLecteurNatif() {
        var registre = IIORegistry.getDefaultInstance();
        var natifs = new ArrayList<ImageReaderSpi>();
        registre.getServiceProviders(ImageReaderSpi.class, false).forEachRemaining(spi -> {
            if (spi.getClass().getName().startsWith(PAQUET_NATIF)) {
                natifs.add(spi);
            }
        });
        for (var spi : natifs) {
            registre.deregisterServiceProvider(spi, ImageReaderSpi.class);
            JOURNAL.info(
                    "Lecteur d'images natif retiré (sécurité) : {}",
                    spi.getClass().getName());
        }
    }
}
