package mr.cjd.site.members.web.dto;

import java.time.LocalDate;
import java.util.Set;
import mr.cjd.site.common.Language;
import mr.cjd.site.members.domain.MemberCategory;
import mr.cjd.site.members.domain.MemberService;
import mr.cjd.site.members.domain.MemberStatus;
import tools.jackson.databind.JsonNode;

/** Saisie d'un membre ; {@code exemption} : objet = pose, {@code null} = retrait, champ absent = inchangée. */
public record MemberInput(
        String name,
        String phone,
        String email,
        LocalDate joinedOn,
        String notes,
        MemberCategory category,
        MemberStatus status,
        Set<String> confirmedWarnings,
        Integer version,
        Language preferredLanguage,
        JsonNode exemption,
        Boolean exemptionMistake) {

    public MemberService.Input toInput() {
        return new MemberService.Input(
                name,
                phone,
                email,
                joinedOn,
                notes,
                category,
                status,
                confirmedWarnings,
                version,
                preferredLanguage,
                exemptionChange());
    }

    private MemberService.ExemptionChange exemptionChange() {
        if (exemption == null) {
            return null;
        }
        if (exemption.isNull()) {
            return new MemberService.ExemptionChange(true, Boolean.TRUE.equals(exemptionMistake), null);
        }
        var reason = exemption.get("reason");
        return new MemberService.ExemptionChange(
                false, false, reason == null || !reason.isString() ? null : reason.asString());
    }
}
