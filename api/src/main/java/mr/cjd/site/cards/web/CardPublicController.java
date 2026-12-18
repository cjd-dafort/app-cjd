package mr.cjd.site.cards.web;

import jakarta.servlet.http.HttpServletRequest;
import mr.cjd.site.cards.domain.CardVerificationService;
import mr.cjd.site.cards.domain.CardVerificationService.Verification;
import mr.cjd.site.cards.infra.VerificationLimiter;
import mr.cjd.site.common.ApiError;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Vérification publique d'une carte (US3) : sans session, jamais mise en cache ni indexée, limitée par IP. Toujours
 * 200 avec un statut (sauf 429), pour ne pas distinguer un code mal formé d'un code inconnu.
 */
@RestController
@RequestMapping("/api/public/cards")
class CardPublicController {

    private final CardVerificationService verification;
    private final VerificationLimiter limiter;

    CardPublicController(CardVerificationService verification, VerificationLimiter limiter) {
        this.verification = verification;
        this.limiter = limiter;
    }

    @GetMapping("/{code}")
    ResponseEntity<Verification> verify(@PathVariable String code, HttpServletRequest request) {
        limiter.consume(request.getRemoteAddr());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Robots-Tag", "noindex")
                .body(verification.verify(code));
    }

    @GetMapping("/{code}/photo")
    ResponseEntity<byte[]> photo(@PathVariable String code, HttpServletRequest request) {
        limiter.consume(request.getRemoteAddr());
        var photo = verification
                .photo(code)
                .orElseThrow(() -> new ApiError(HttpStatus.NOT_FOUND, "Photo introuvable", "Aucune photo."));
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                .cacheControl(CacheControl.noStore())
                .header("X-Robots-Tag", "noindex")
                .header("X-Content-Type-Options", "nosniff")
                .body(photo);
    }
}
