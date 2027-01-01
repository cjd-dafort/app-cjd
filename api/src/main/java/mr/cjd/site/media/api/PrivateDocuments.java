package mr.cjd.site.media.api;

import java.io.InputStream;

/**
 * Documents privés d'un autre module, par exemple les justificatifs de la caisse (SPEC 013, R-06) : jamais servis au
 * public, ni par Caddy ni par {@code /media}. Le type réel est vérifié par les octets ; une photo est redressée selon son
 * orientation EXIF puis réencodée en JPEG sans aucune métadonnée (position GPS comprise) ; un PDF est gardé tel quel.
 */
public interface PrivateDocuments {

    /**
     * Vérifie et enregistre le document sous {@code private/{folder}/{aaaa}/{mm}/{uuid}.{jpg|pdf}}.
     *
     * @throws mr.cjd.site.common.ApiError 413 au-delà de 15 Mo ; 415 si ce n'est ni une photo (JPEG, PNG, WebP) ni un
     *     PDF ; 422 si la photo est illisible
     */
    StoredDocument store(String folder, byte[] content);

    InputStream read(String key);

    /** Supprime le fichier ; sans effet s'il n'existe pas. */
    void delete(String key);

    /** Comme {@link #delete}, sans interrompre les suppressions suivantes : la clé en échec est journalisée. */
    default void deleteQuietly(String key) {
        try {
            delete(key);
        } catch (RuntimeException e) {
            System.getLogger(PrivateDocuments.class.getName())
                    .log(System.Logger.Level.ERROR, "Fichier privé non supprimé : " + key, e);
        }
    }

    /** Exécute un traitement qui décode une image : un seul à la fois dans toute l'API. */
    <T> T decoding(java.util.function.Supplier<T> working);
}
