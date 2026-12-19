package mr.cjd.site.members.domain;

import mr.cjd.site.common.ApiError;
import org.springframework.http.HttpStatus;

/** 409 {@code DUES_CHANGED} : la situation du membre n'est plus celle de l'écran ; porte la ligne à jour (R-05). */
public class DuesChangedException extends ApiError {

    private final transient DueService.Line line;

    DuesChangedException(DueService.Line line) {
        super(
                HttpStatus.CONFLICT,
                "Situation modifiée",
                "La situation de ce membre vient de changer. Vérifiez les mois et le montant, puis validez de nouveau.");
        with("code", "DUES_CHANGED");
        this.line = line;
    }

    public DueService.Line line() {
        return line;
    }
}
