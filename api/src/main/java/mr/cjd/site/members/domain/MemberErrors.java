package mr.cjd.site.members.domain;

import java.util.List;
import mr.cjd.site.common.ApiError;
import org.springframework.http.HttpStatus;

/** Erreurs du registre et des cotisations, avec les libellés de la spec. */
public final class MemberErrors {

    public static final String AMOUNT = "Le montant doit être un nombre entier de MRU supérieur à 0";

    private MemberErrors() {}

    public static ApiError field(String field, String message) {
        return new ApiError(
                HttpStatus.BAD_REQUEST,
                "Saisie invalide",
                message,
                null,
                List.of(new ApiError.FieldError(field, message)));
    }

    public static ApiError notFound(String what) {
        return new ApiError(HttpStatus.NOT_FOUND, "Introuvable", what + " introuvable.");
    }

    public static ApiError conflict(String code, String detail) {
        return new ApiError(HttpStatus.CONFLICT, "Action impossible", detail).with("code", code);
    }

    public static ApiError stale() {
        return new ApiError(
                HttpStatus.CONFLICT,
                "Modifié entre-temps",
                "Cette fiche vient d'être modifiée par quelqu'un d'autre. Rechargez-la avant d'enregistrer.");
    }
}
