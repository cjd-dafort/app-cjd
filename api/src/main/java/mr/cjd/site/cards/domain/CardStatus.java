package mr.cjd.site.cards.domain;

/** Statut stocké d'une carte (data-model.md) ; « expirée » se calcule d'après sa fin de validité. */
public enum CardStatus {
    ACTIVE,
    REVOKED,
    REPLACED
}
