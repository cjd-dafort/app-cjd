package mr.cjd.site.members.web.dto;

import java.util.UUID;
import mr.cjd.site.members.domain.DueStatus;
import mr.cjd.site.members.domain.Member;
import mr.cjd.site.members.domain.MemberStatus;

/** Ligne du registre ; {@code dueStatus} est le statut de cotisation de l'exercice courant (actifs seulement). */
public record MemberSummary(
        UUID id, String name, String phone, MemberStatus status, boolean anonymized, DueStatus dueStatus) {

    public static MemberSummary of(Member m, DueStatus dueStatus) {
        return new MemberSummary(m.getId(), m.getName(), m.getPhone(), m.getStatus(), m.isAnonymized(), dueStatus);
    }
}
