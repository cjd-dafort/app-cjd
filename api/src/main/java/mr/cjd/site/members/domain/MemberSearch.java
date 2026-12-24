package mr.cjd.site.members.domain;

import java.util.regex.Pattern;
import mr.cjd.site.common.MemberNumbers;

/** Recherche du registre (SPEC 014.1, FR-003) : nom sans casse ni accents, téléphone ou numéro CJD. */
public final class MemberSearch {

    private static final Pattern NUMBER = Pattern.compile("cjd[\\s-]*(\\d+)");
    private static final Pattern PHONE = Pattern.compile("[\\d\\s+().-]+");

    private MemberSearch() {}

    public static boolean matches(Member member, String query) {
        var q = Member.searchKey(query);
        if (q.isEmpty()) {
            return true;
        }
        var number = NUMBER.matcher(q);
        if (number.matches()) {
            var wanted = number.group(1).replaceFirst("^0+(?=\\d)", "");
            return member.getMemberNumber() != null
                    && String.valueOf(member.getMemberNumber()).equals(wanted);
        }
        if (Member.searchKey(member.getName()).contains(q)) {
            return true;
        }
        if (!PHONE.matcher(q).matches()) {
            return false;
        }
        var digits = q.replaceAll("\\D", "");
        if (digits.isEmpty()) {
            return false;
        }
        var label = MemberNumbers.format(member.getMemberNumber());
        return (member.getPhone() != null
                        && member.getPhone().replaceAll("\\D", "").contains(digits))
                || (label != null && label.substring("CJD-".length()).equals(digits));
    }
}
