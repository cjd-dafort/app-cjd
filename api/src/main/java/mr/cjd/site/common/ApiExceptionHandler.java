package mr.cjd.site.common;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.util.unit.DataSize;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

/** Erreurs au format RFC 9457, libellés en français, détail par champ de formulaire. */
@RestControllerAdvice
class ApiExceptionHandler {

    @ExceptionHandler(ApiError.class)
    ResponseEntity<ProblemDetail> errorApi(ApiError error) {
        var problem = ProblemDetail.forStatusAndDetail(error.status(), error.getMessage());
        problem.setTitle(error.title());
        if (!error.errors().isEmpty()) {
            problem.setProperty("errors", error.errors());
        }
        error.properties().forEach(problem::setProperty);
        var response = ResponseEntity.status(error.status()).contentType(MediaType.APPLICATION_PROBLEM_JSON);
        if (error.retryInSeconds() != null) {
            response = response.header(HttpHeaders.RETRY_AFTER, String.valueOf(error.retryInSeconds()));
        }
        return response.body(problem);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ProblemDetail> validation(MethodArgumentNotValidException exception) {
        List<ApiError.FieldError> errors = exception.getBindingResult().getFieldErrors().stream()
                .map(e -> new ApiError.FieldError(e.getField(), e.getDefaultMessage()))
                .toList();
        var problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Certains champs sont invalides.");
        problem.setTitle("Requête invalide");
        problem.setProperty("errors", errors);
        return ResponseEntity.badRequest()
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    private final DataSize generalLimit;

    ApiExceptionHandler(@Value("${spring.servlet.multipart.max-file-size}") DataSize generalLimit) {
        this.generalLimit = generalLimit;
    }

    /** La limite annoncée est celle de la route : 2 Mo pour le logo des paramètres, la limite générale sinon. */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<ProblemDetail> fileTooHeavy(HttpServletRequest httpRequest) {
        var limit = FileLimits.LOGO_PATH.equals(httpRequest.getRequestURI()) ? FileLimits.LOGO : generalLimit;
        return errorApi(ApiError.fileTooLarge(limit));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ProblemDetail> unreadableBody(HttpMessageNotReadableException exception) {
        var problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "La requête est illisible ou contient une valeur inconnue.");
        problem.setTitle("Requête invalide");
        return ResponseEntity.badRequest()
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }
}
