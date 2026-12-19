package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 014, US1 (T011) : registre des membres. */
class MemberRegistryTests extends MembersIntegrationTest {

    @Test
    void addedMemberIsActiveWithNormalizedPhone() {
        var treasurer = openSession("TREASURER").browser();
        var created = json(
                expected(treasurer.post(MEMBERS, body(memberFields("Aminetou", "22 33-44.55"))), HttpStatus.CREATED));
        assertThat(created.get("status").asString()).isEqualTo("ACTIVE");
        assertThat(created.get("phone").asString()).isEqualTo("22334455");
        var list = json(expected(treasurer.get(MEMBERS + "?status=ACTIVE"), HttpStatus.OK));
        assertThat(list.findValuesAsString("name")).contains("Aminetou");
        assertThat(auditActions()).contains("member.created");
        var labels = jdbc.queryForList("select label from audit_log", String.class);
        assertThat(String.join(" ", labels)).doesNotContain("22334455").doesNotContain("Aminetou");
    }

    @Test
    void foreignPhoneAndArabicNameAreAccepted() {
        var treasurer = openSession("TREASURER").browser();
        var created = json(expected(
                treasurer.post(MEMBERS, body(memberFields("أمينة ولد محمد", "+33 6 12 34 56 78"))),
                HttpStatus.CREATED));
        assertThat(created.get("phone").asString()).isEqualTo("+33612345678");
        expected(treasurer.post(MEMBERS, body(memberFields("Sans téléphone", ""))), HttpStatus.BAD_REQUEST);
        expected(treasurer.post(MEMBERS, body(memberFields("Mauvais", "12345678"))), HttpStatus.BAD_REQUEST);
    }

    @Test
    void duplicateContactWarnsThenAcceptsConfirmation() {
        var treasurer = openSession("TREASURER").browser();
        var first = id(json(
                expected(treasurer.post(MEMBERS, body(memberFields("Fatimetou", "33445566"))), HttpStatus.CREATED)));
        var conflict = json(
                expected(treasurer.post(MEMBERS, body(memberFields("Mariem", "33 44 55 66"))), HttpStatus.CONFLICT));
        assertThat(conflict.get("code").asString()).isEqualTo("DUPLICATE_CONTACT");
        assertThat(conflict.get("existingMemberId").asString()).isEqualTo(first.toString());
        expected(
                treasurer.post(
                        MEMBERS,
                        body(with(
                                memberFields("Mariem", "33445566"),
                                "confirmedWarnings",
                                List.of("DUPLICATE_CONTACT")))),
                HttpStatus.CREATED);
    }

    @Test
    void formerMemberLeavesUpcomingDuesAndStaysInHistory() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var id = member(admin, "Sidi");
        var detail = json(expected(admin.get(MEMBERS + "/" + id), HttpStatus.OK));
        var patch = with(
                with(memberFields("Sidi", detail.get("phone").asString()), "status", "FORMER"),
                "version",
                detail.get("version").asInt());
        var former = json(expected(admin.patch(MEMBERS + "/" + id, body(patch)), HttpStatus.OK));
        assertThat(former.get("status").asString()).isEqualTo("FORMER");
        assertThat(former.get("leftAt").isNull()).isFalse();
        assertThat(overview(admin, currentYear()).get("lines").findValuesAsString("memberId"))
                .doesNotContain(id.toString());
        assertThat(json(admin.get(MEMBERS)).findValuesAsString("id")).contains(id.toString());
    }

    @Test
    void staleVersionIsRefused() {
        var treasurer = openSession("TREASURER").browser();
        var id = member(treasurer, "Ahmed");
        var patch = with(memberFields("Ahmed", nextPhone()), "version", 99);
        expected(treasurer.patch(MEMBERS + "/" + id, body(patch)), HttpStatus.CONFLICT);
    }

    @Test
    void memberWithPaymentsCannotBeDeletedButOneWithoutCan() {
        var treasurer = openSession("TREASURER").browser();
        currentScale(openSession("ADMIN").browser(), 200);
        var account = account(treasurer, "Caisse registre", "CASH", 0);
        var paid = member(treasurer, "Khadijetou");
        expected(pay(treasurer, paid, currentYear(), payment(account, 200)), HttpStatus.CREATED);
        var refused = json(expected(treasurer.call("DELETE", MEMBERS + "/" + paid, ""), HttpStatus.CONFLICT));
        assertThat(refused.get("code").asString()).isEqualTo("HAS_PAYMENTS");
        var mistake = member(treasurer, "Erreur de saisie");
        expected(treasurer.call("DELETE", MEMBERS + "/" + mistake, ""), HttpStatus.NO_CONTENT);
        expected(treasurer.get(MEMBERS + "/" + mistake), HttpStatus.NOT_FOUND);
    }
}
