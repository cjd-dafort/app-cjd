package mr.cjd.site.commun;

import org.springframework.util.unit.DataSize;

/** Plafonds de poids des fichiers envoyés, partagés par le gestionnaire d'erreurs et les modules concernés. */
public final class LimitesFichiers {

    /** Logo de l'association (SPEC 002) : plus bas que la limite générale des médias (SPEC 003, 15 Mo). */
    public static final DataSize LOGO = DataSize.ofMegabytes(2);

    /** Chemin du téléversement du logo des paramètres : seul cas où la limite est celle du logo. */
    public static final String CHEMIN_LOGO = "/api/admin/parametres/logo";

    private LimitesFichiers() {}

    /** « 15 Mo », « 2 Mo » : le poids en mégaoctets entiers, pour les messages destinés au bureau. */
    public static String enMo(DataSize taille) {
        return (taille.toBytes() / DataSize.ofMegabytes(1).toBytes()) + " Mo";
    }
}
