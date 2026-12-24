package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.util.UUID;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.members.api.MemberDirectory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.support.TransactionTemplate;

/** SPEC 014, T044 et SPEC 021, T009 : lecture d'un membre pour les cartes, sans donnée de contact. */
class MemberDirectoryTests extends MembersIntegrationTest {

    @Autowired
    MemberDirectory directory;

    @Autowired
    TransactionTemplate transactions;

    @Test
    void findsNameActivityAndCardFieldsOnly() {
        var treasurer = openSession("TREASURER").browser();
        var id = member(treasurer, "Annuaire");
        var found = directory.find(id).orElseThrow();
        assertThat(found.name()).isEqualTo("Annuaire");
        assertThat(found.active()).isTrue();
        assertThat(found.memberNumber()).isNull();
        assertThat(found.hasPhoto()).isFalse();
        // Aucun champ de contact : nom, activité, catégorie, numéro, photo.
        assertThat(MemberDirectory.MemberSummary.class.getRecordComponents())
                .extracting(c -> c.getName())
                .doesNotContain("phone", "email");
        assertThat(directory.find(UUID.randomUUID())).isEmpty();
    }

    private boolean linkable(UUID id) {
        return Boolean.TRUE.equals(
                transactions.execute(t -> directory.lockIdentified(id).isPresent()));
    }

    /** SPEC 007.1 : seule une fiche existante et non anonymisée peut être reliée. */
    @Test
    void onlyIdentifiedMembersCanBeLinked() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "À relier");
        assertThat(linkable(id)).isTrue();
        assertThat(linkable(UUID.randomUUID())).isFalse();

        expected(admin.post(MEMBERS + "/" + id + "/anonymize", "{}"), HttpStatus.OK);

        assertThat(linkable(id)).isFalse();
    }

    @Test
    void exemptMemberIsEligible() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 300);
        var id = member(admin, "Exempté carte");
        exempt(admin, id);
        var eligibility = directory.eligibility(id);
        assertThat(eligibility.eligible()).isTrue();
        assertThat(eligibility.dueStatus()).isEqualTo("EXEMPT");
        assertThat(eligibility.reason()).isNull();
        assertThat(eligibility.fiscalYear()).isEqualTo(currentYear());
    }

    @Test
    void upToDateMemberIsEligible() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 300);
        var account = account(admin, "Caisse cartes", "CASH", 0);
        var id = member(admin, "À jour carte");
        expected(pay(admin, id, currentYear(), payment(account, 300 * 12)), HttpStatus.CREATED);
        assertThat(directory.eligibility(id).eligible()).isTrue();
    }

    @Test
    void lateMemberGetsTheReasonWithMonthAndAmount() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var id = member(admin, "En retard carte");
        var eligibility = directory.eligibility(id);
        // Pendant le délai de grâce de septembre, rien n'est encore dû.
        assumeTrue(!"UP_TO_DATE".equals(eligibility.dueStatus()));
        assertThat(eligibility.eligible()).isFalse();
        assertThat(eligibility.dueStatus()).isIn("LATE", "PARTIAL");
        assertThat(eligibility.reason())
                .startsWith("Cotisation")
                .contains("MRU")
                .contains("septembre");
    }

    @Test
    void formerMemberIsNotEligible() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "Ancien carte");
        jdbc.update("update member set status = 'FORMER', left_at = current_date where id = ?", id);
        var eligibility = directory.eligibility(id);
        assertThat(eligibility.eligible()).isFalse();
        assertThat(eligibility.reason()).contains("Ancien");
        assertThatThrownBy(() -> directory.eligibility(UUID.randomUUID()))
                .isInstanceOfSatisfying(
                        ApiError.class, e -> assertThat(e.status()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void memberNumberIsAssignedOnceAndNeverReused() {
        var admin = openSession("ADMIN").browser();
        var first = member(admin, "Numéro un");
        var second = member(admin, "Numéro deux");
        int a = transactions.execute(s -> directory.assignMemberNumber(first));
        int again = transactions.execute(s -> directory.assignMemberNumber(first));
        int b = transactions.execute(s -> directory.assignMemberNumber(second));
        assertThat(again).isEqualTo(a);
        assertThat(b).isGreaterThan(a);
        assertThat(directory.find(first).orElseThrow().memberNumber()).isEqualTo(a);
        // Un numéro tiré dans une transaction annulée n'est pas rendu.
        var third = member(admin, "Numéro trois");
        transactions.execute(s -> {
            directory.assignMemberNumber(third);
            s.setRollbackOnly();
            return null;
        });
        int c = transactions.execute(s -> directory.assignMemberNumber(third));
        assertThat(c).isGreaterThan(b + 1);
    }
}
