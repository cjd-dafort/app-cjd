package mr.cjd.site.common;

import org.springframework.util.unit.DataSize;

/** Plafonds de poids des fichiers envoyés, partagés par le gestionnaire d'erreurs et les modules concernés. */
public final class FileLimits {

    /** Logo de l'association (SPEC 002) : plus bas que la limite générale des médias (SPEC 003, 15 Mo). */
    public static final DataSize LOGO = DataSize.ofMegabytes(2);

    /** Chemin du téléversement du logo des paramètres : seul cas où la limite est celle du logo. */
    public static final String LOGO_PATH = "/api/admin/settings/logo";

    private FileLimits() {}

    /** « 15 Mo », « 2 Mo » : le poids en mégaoctets entiers, pour les messages destinés au bureau. */
    public static String enMo(DataSize size) {
        return (size.toBytes() / DataSize.ofMegabytes(1).toBytes()) + " Mo";
    }
}
