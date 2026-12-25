package mr.cjd.site.reports.domain;

import java.util.List;
import mr.cjd.site.common.ApiError;
import org.springframework.http.HttpStatus;

/** Erreurs des rapports, des subventions et de la synthèse publique, avec les libellés de la spec. */
public final class ReportErrors {

    private ReportErrors() {}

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

    public static ApiError unprocessable(String code, String detail) {
        return new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Action impossible", detail).with("code", code);
    }

    public static ApiError grantClosed() {
        return unprocessable(
                "GRANT_CLOSED", "Cette subvention est clôturée : rouvrez-la pour y rattacher une opération.");
    }

    public static ApiError missingVersion() {
        return field("version", "La version affichée est obligatoire. Rechargez la page.");
    }

    public static ApiError stale() {
        return new ApiError(
                HttpStatus.CONFLICT,
                "Modifié entre-temps",
                "Ces informations viennent d'être modifiées par quelqu'un d'autre. Rechargez avant d'enregistrer.");
    }

    /** Version exigée et à jour (règle de la SPEC 013). */
    public static void checkVersion(Integer given, int current) {
        if (given == null) {
            throw missingVersion();
        }
        if (given != current) {
            throw stale();
        }
    }
}
