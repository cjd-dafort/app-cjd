package mr.cjd.site.cards.domain;

import java.time.Instant;

/** Statut affiché par la page publique de vérification (FR-006). */
public enum PublicStatus {
    VALID,
    EXPIRED,
    REVOKED,
    REPLACED,
    NOT_FOUND;

    /** Ordre de data-model.md : révoquée, remplacée, puis expirée, sinon valide. */
    public static PublicStatus of(MembershipCard card, Instant now) {
        if (card == null) {
            return NOT_FOUND;
        }
        return switch (card.getStatus()) {
            case REVOKED -> REVOKED;
            case REPLACED -> REPLACED;
            case ACTIVE -> card.isExpired(now) ? EXPIRED : VALID;
        };
    }
}
