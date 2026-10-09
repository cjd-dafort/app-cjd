package mr.cjd.site.common;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.util.unit.DataSize;

/** Erreur métier convertie en {@code ProblemDetail} (RFC 9457) par {@link ApiExceptionHandler}. */
public class ApiError extends RuntimeException {

    public record FieldError(String field, String message) {}

    private final HttpStatus status;
    private final String title;
    private final Long retryInSeconds;
    private final List<FieldError> errors;
    private final Map<String, Object> properties = new LinkedHashMap<>();

    public ApiError(HttpStatus status, String title, String detail) {
        this(status, title, detail, null, List.of());
    }

    public ApiError(HttpStatus status, String title, String detail, Long retryInSeconds, List<FieldError> errors) {
        super(detail);
        this.status = status;
        this.title = title;
        this.retryInSeconds = retryInSeconds;
        this.errors = errors;
    }

    /** 429 : trop de tentatives, avec le délai avant de pouvoir réessayer. */
    public static ApiError tooManyRequests(long seconds) {
        return new ApiError(
                HttpStatus.TOO_MANY_REQUESTS,
                "Trop de tentatives",
                "Trop de tentatives. Réessayez dans quelques minutes.",
                seconds,
                List.of());
    }

    /** 413 : fichier plus lourd que la limite de l'emplacement. */
    public static ApiError fileTooLarge(DataSize limit) {
        return new ApiError(
                HttpStatus.CONTENT_TOO_LARGE, "Fichier trop lourd", "Le fichier dépasse " + FileLimits.enMo(limit));
    }

    /** 410 : lien déjà utilisé, expiré ou remplacé. */
    public static ApiError invalidLink() {
        return new ApiError(
                HttpStatus.GONE, "Lien invalide", "Ce lien a déjà été utilisé ou a expiré. Demandez un nouveau lien.");
    }

    /** Ajoute une propriété au corps de l'erreur (ex. {@code updatedBy}, {@code usages}) ; renvoie l'erreur. */
    public ApiError with(String name, Object value) {
        properties.put(name, value);
        return this;
    }

    public Map<String, Object> properties() {
        return properties;
    }

    public HttpStatus status() {
        return status;
    }

    public String title() {
        return title;
    }

    public Long retryInSeconds() {
        return retryInSeconds;
    }

    public List<FieldError> errors() {
        return errors;
    }
}
