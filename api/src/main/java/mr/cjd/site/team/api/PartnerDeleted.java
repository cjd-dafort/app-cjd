package mr.cjd.site.team.api;

import java.util.UUID;

/**
 * Publié, de façon synchrone et dans la transaction, quand un partenaire est supprimé (SPEC 007.2). Les rapports y
 * retirent leur rattachement ; le nom du bailleur, saisi sur la subvention, reste.
 */
public record PartnerDeleted(UUID partnerId) {}
