package mr.cjd.site.members.web.dto;

import java.time.LocalDate;
import java.util.Set;
import mr.cjd.site.members.domain.MemberCategory;
import mr.cjd.site.members.domain.MemberService;
import mr.cjd.site.members.domain.MemberStatus;

public record MemberInput(
        String name,
        String phone,
        String email,
        LocalDate joinedOn,
        String notes,
        MemberCategory category,
        MemberStatus status,
        Set<String> confirmedWarnings,
        Integer version) {

    public MemberService.Input toInput() {
        return new MemberService.Input(
                name, phone, email, joinedOn, notes, category, status, confirmedWarnings, version);
    }
}
