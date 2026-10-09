package mr.cjd.site.commun;

import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

/** Erreurs au format RFC 9457, libellés en français, détail par champ de formulaire. */
@RestControllerAdvice
class ErreursHandler {

    @ExceptionHandler(ErreurApi.class)
    ResponseEntity<ProblemDetail> erreurApi(ErreurApi erreur) {
        var probleme = ProblemDetail.forStatusAndDetail(erreur.statut(), erreur.getMessage());
        probleme.setTitle(erreur.titre());
        if (!erreur.erreurs().isEmpty()) {
            probleme.setProperty("erreurs", erreur.erreurs());
        }
        var reponse = ResponseEntity.status(erreur.statut()).contentType(MediaType.APPLICATION_PROBLEM_JSON);
        if (erreur.reessayerDansSecondes() != null) {
            reponse = reponse.header(HttpHeaders.RETRY_AFTER, String.valueOf(erreur.reessayerDansSecondes()));
        }
        return reponse.body(probleme);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ProblemDetail> validation(MethodArgumentNotValidException exception) {
        List<ErreurApi.ErreurChamp> erreurs = exception.getBindingResult().getFieldErrors().stream()
                .map(e -> new ErreurApi.ErreurChamp(e.getField(), e.getDefaultMessage()))
                .toList();
        var probleme = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Certains champs sont invalides.");
        probleme.setTitle("Requête invalide");
        probleme.setProperty("erreurs", erreurs);
        return ResponseEntity.badRequest()
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(probleme);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<ProblemDetail> fichierTropLourd(MaxUploadSizeExceededException exception) {
        var probleme = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONTENT_TOO_LARGE, "Le fichier est trop lourd (2 Mo au maximum).");
        probleme.setTitle("Fichier trop lourd");
        return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE)
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(probleme);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ProblemDetail> corpsIllisible(HttpMessageNotReadableException exception) {
        var probleme = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "La requête est illisible ou contient une valeur inconnue.");
        probleme.setTitle("Requête invalide");
        return ResponseEntity.badRequest()
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(probleme);
    }
}
