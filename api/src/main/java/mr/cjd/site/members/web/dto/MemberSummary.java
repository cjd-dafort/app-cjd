package mr.cjd.site.members.web.dto;

import java.util.UUID;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.members.domain.DueStatus;
import mr.cjd.site.members.domain.Member;
import mr.cjd.site.members.domain.MemberCategory;
import mr.cjd.site.members.domain.MemberStatus;

/** Ligne du registre ; {@code dueStatus} est le statut de cotisation de l'exercice courant (actifs seulement). */
public record MemberSummary(
        UUID id,
        String memberNumber,
        String name,
        String phone,
        MemberCategory category,
        MemberStatus status,
        boolean anonymized,
        DueStatus dueStatus,
        boolean hasPhoto) {

    public static MemberSummary of(Member m, DueStatus dueStatus) {
        return new MemberSummary(
                m.getId(),
                MemberNumbers.format(m.getMemberNumber()),
                m.getName(),
                m.getPhone(),
                m.getCategory(),
                m.getStatus(),
                m.isAnonymized(),
                dueStatus,
                m.getPhotoKey() != null);
    }
}
