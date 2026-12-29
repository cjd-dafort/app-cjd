package mr.cjd.site.cashbook.domain;

import java.util.List;
import mr.cjd.site.common.ApiError;
import org.springframework.http.HttpStatus;

/** Erreurs de la caisse, avec les libellés de la spec. */
public final class CashErrors {

    public static final String AMOUNT = "Le montant doit être un nombre entier de MRU supérieur à 0";
    public static final String INSUFFICIENT_BALANCE = "Solde insuffisant";
    public static final String RECEIPT_REQUIRED = "Joignez un justificatif";
    public static final String OTHER_VALIDATOR = "Une autre personne doit valider";
    public static final String ALREADY_HANDLED = "Déjà traitée";

    private CashErrors() {}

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

    public static ApiError conflict(String detail) {
        return new ApiError(HttpStatus.CONFLICT, "Action impossible", detail);
    }

    public static ApiError alreadyHandled() {
        return new ApiError(
                HttpStatus.CONFLICT,
                ALREADY_HANDLED,
                "Déjà traitée : cette opération a été validée, rejetée ou annulée entre-temps.");
    }

    public static ApiError forbidden(String detail) {
        return new ApiError(HttpStatus.FORBIDDEN, "Accès refusé", detail);
    }
}
