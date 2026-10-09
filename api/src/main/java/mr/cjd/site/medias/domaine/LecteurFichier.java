package mr.cjd.site.medias.domaine;

import java.io.IOException;

/**
 * Donne les octets du fichier envoyé, <b>au moment où le service le demande</b> : la lecture (jusqu'à 15 Mo en mémoire)
 * n'a lieu qu'une fois le permis de traitement obtenu, pour que des envois en attente ne saturent pas le tas.
 */
@FunctionalInterface
public interface LecteurFichier {

    byte[] lire() throws IOException;
}
