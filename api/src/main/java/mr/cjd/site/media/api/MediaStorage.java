package mr.cjd.site.media.api;

import java.io.InputStream;
import java.net.URI;

/**
 * Accès aux fichiers médias (ADR-0003). Tout code qui lit ou écrit un média passe par cette interface, pour pouvoir
 * passer d'un volume de fichiers à un stockage S3 sans toucher aux appelants.
 */
public interface MediaStorage {

    /** Enregistre (ou remplace) le contenu sous cette clé ; renvoie son adresse publique. */
    URI save(String key, InputStream content, String typeMime);

    InputStream read(String key);

    /** Supprime le fichier ; sans effet s'il n'existe pas. */
    void delete(String key);

    URI urlPublic(String key);

    /**
     * Les fichiers dont la clé commence par ce préfixe (vide : tout le stockage), triés par clé. Sert au balayage des
     * fichiers orphelins ; les envois en cours d'écriture n'y figurent pas.
     */
    java.util.List<StoredKey> list(String prefix);
}
