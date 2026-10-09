package mr.cjd.site.commun;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.util.unit.DataSize;

/** Erreur métier convertie en {@code ProblemDetail} (RFC 9457) par {@link ErreursHandler}. */
public class ErreurApi extends RuntimeException {

    public record ErreurChamp(String champ, String message) {}

    private final HttpStatus statut;
    private final String titre;
    private final Long reessayerDansSecondes;
    private final List<ErreurChamp> erreurs;
    private final Map<String, Object> proprietes = new LinkedHashMap<>();

    public ErreurApi(HttpStatus statut, String titre, String detail) {
        this(statut, titre, detail, null, List.of());
    }

    public ErreurApi(
            HttpStatus statut, String titre, String detail, Long reessayerDansSecondes, List<ErreurChamp> erreurs) {
        super(detail);
        this.statut = statut;
        this.titre = titre;
        this.reessayerDansSecondes = reessayerDansSecondes;
        this.erreurs = erreurs;
    }

    /** 429 : trop de tentatives, avec le délai avant de pouvoir réessayer. */
    public static ErreurApi tropDeDemandes(long secondes) {
        return new ErreurApi(
                HttpStatus.TOO_MANY_REQUESTS,
                "Trop de tentatives",
                "Trop de tentatives. Réessayez dans quelques minutes.",
                secondes,
                List.of());
    }

    /** 413 : fichier plus lourd que la limite de l'emplacement. */
    public static ErreurApi fichierTropGros(DataSize limite) {
        return new ErreurApi(
                HttpStatus.CONTENT_TOO_LARGE,
                "Fichier trop lourd",
                "Le fichier dépasse " + LimitesFichiers.enMo(limite));
    }

    /** 410 : lien déjà utilisé, expiré ou remplacé. */
    public static ErreurApi lienInvalide() {
        return new ErreurApi(
                HttpStatus.GONE, "Lien invalide", "Ce lien a déjà été utilisé ou a expiré. Demandez un nouveau lien.");
    }

    /** Ajoute une propriété au corps de l'erreur (ex. {@code modifiePar}, {@code usages}) ; renvoie l'erreur. */
    public ErreurApi avec(String nom, Object valeur) {
        proprietes.put(nom, valeur);
        return this;
    }

    public Map<String, Object> proprietes() {
        return proprietes;
    }

    public HttpStatus statut() {
        return statut;
    }

    public String titre() {
        return titre;
    }

    public Long reessayerDansSecondes() {
        return reessayerDansSecondes;
    }

    public List<ErreurChamp> erreurs() {
        return erreurs;
    }
}
