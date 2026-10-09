package mr.cjd.site.commun;

import java.util.Locale;
import org.springframework.http.HttpStatus;

/** Langue du site public (constitution, principe I). Partagée par les modules qui servent le site. */
public enum Langue {
    FR,
    AR;

    public String code() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** Accepte {@code fr} ou {@code ar} (sans tenir compte de la casse) ; sinon 400 « Langue inconnue ». */
    public static Langue depuis(String code) {
        if (code != null) {
            for (var langue : values()) {
                if (langue.code().equals(code.strip().toLowerCase(Locale.ROOT))) {
                    return langue;
                }
            }
        }
        throw new ErreurApi(
                HttpStatus.BAD_REQUEST, "Langue inconnue", "La langue demandée doit être « fr » ou « ar ».");
    }
}
