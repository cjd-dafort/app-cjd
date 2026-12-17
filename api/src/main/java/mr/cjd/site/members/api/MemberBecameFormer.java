package mr.cjd.site.members.api;

import java.util.UUID;

/**
 * Publié, de façon synchrone et dans la transaction du changement, quand un membre passe « Ancien » (fiche modifiée ou
 * anonymisation). La SPEC 021 y révoque sa carte active (FR-011).
 */
public record MemberBecameFormer(UUID memberId, UUID author) {}
