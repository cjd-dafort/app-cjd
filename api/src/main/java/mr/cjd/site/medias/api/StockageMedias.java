package mr.cjd.site.medias.api;

import java.io.InputStream;
import java.net.URI;

/**
 * Accès aux fichiers médias (ADR-0003). Tout code qui lit ou écrit un média passe par cette interface, pour pouvoir
 * passer d'un volume de fichiers à un stockage S3 sans toucher aux appelants.
 */
public interface StockageMedias {

    /** Enregistre (ou remplace) le contenu sous cette clé ; renvoie son adresse publique. */
    URI enregistrer(String cle, InputStream contenu, String typeMime);

    InputStream lire(String cle);

    /** Supprime le fichier ; sans effet s'il n'existe pas. */
    void supprimer(String cle);

    URI urlPublique(String cle);

    /**
     * Les fichiers dont la clé commence par ce préfixe (vide : tout le stockage), triés par clé. Sert au balayage des
     * fichiers orphelins ; les envois en cours d'écriture n'y figurent pas.
     */
    java.util.List<CleStockee> lister(String prefixe);
}
