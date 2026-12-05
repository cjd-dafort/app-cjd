package mr.cjd.site.cashbook.web;

import mr.cjd.site.cashbook.domain.CashErrors;
import mr.cjd.site.common.ApiError;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Deux décisions simultanées sur la même opération (research R-08) : la seconde échoue sur le verrou optimiste et
 * reçoit 409 « Déjà traitée », au format commun des erreurs ({@link ApiError}).
 */
@RestControllerAdvice(basePackageClasses = CashBookExceptions.class)
@Order(Ordered.HIGHEST_PRECEDENCE)
class CashBookExceptions {

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    ResponseEntity<ProblemDetail> concurrentDecision(ObjectOptimisticLockingFailureException e) {
        ApiError error = CashErrors.alreadyHandled();
        var problem = ProblemDetail.forStatusAndDetail(error.status(), error.getMessage());
        problem.setTitle(error.title());
        return ResponseEntity.status(error.status())
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }
}
