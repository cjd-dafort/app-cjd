package mr.cjd.site.members.api;

import java.util.UUID;

/**
 * Publié, de façon synchrone et dans la transaction, quand un membre est anonymisé à sa demande (droit à l'effacement).
 * La SPEC 021 y efface le nom imprimé sur ses cartes : {@code anonymizedName} est le libellé qui le remplace.
 */
public record MemberAnonymized(UUID memberId, String anonymizedName) {}
