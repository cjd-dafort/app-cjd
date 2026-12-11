package mr.cjd.site.content.api;

import java.time.Instant;
import java.util.Optional;

/**
 * Jetons d'aperçu signés (SPEC 004 R-04) offerts aux autres modules (SPEC 015 : synthèse de transparence) : un jeton
 * porte une finalité et une date d'expiration ; il ouvre la version de travail de ce seul contenu.
 */
public interface PreviewTokens {

    record Issued(String token, Instant expiresAt) {}

    Issued issue(String purpose);

    /** Finalité d'un jeton authentique et non expiré, ou vide. */
    Optional<String> purposeOf(String token);
}
