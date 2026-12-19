package mr.cjd.site.members.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import mr.cjd.site.members.domain.DueCalculator.Frozen;
import mr.cjd.site.members.domain.DueCalculator.Input;
import mr.cjd.site.members.domain.DueCalculator.Result;
import mr.cjd.site.members.domain.DueCalculator.Scale;
import mr.cjd.site.members.domain.DueCalculator.Subject;
import org.junit.jupiter.api.Test;

/**
 * SPEC 022, FR-003 et FR-004 : le calcul d'un exercice, sans base, à date fixe. Exercice 2026-2027, délai de 30 jours :
 * au 19 décembre 2026, septembre (échu le 1er octobre), octobre et novembre sont échus, décembre ne l'est pas.
 */
class DueCalculatorTests {

    private static final LocalDate TODAY = LocalDate.parse("2026-12-19");
    private static final LocalDate SINCE_SEPTEMBER = LocalDate.parse("2026-09-01");

    private static Scale prices(Long student, Long active) {
        var amounts = new HashMap<MemberCategory, Long>();
        if (student != null) {
            amounts.put(MemberCategory.STUDENT, student);
        }
        if (active != null) {
            amounts.put(MemberCategory.ACTIVE_MEMBER, active);
        }
        return new Scale(amounts, 30);
    }

    private static Subject student() {
        return new Subject(MemberCategory.STUDENT, SINCE_SEPTEMBER, null, null);
    }

    /** Construction d'une entrée : un exercice 2026, des parts payées par mois, rien d'autre par défaut. */
    private static final class Builder {
        int fiscalYear = 2026;
        Subject member = student();
        Scale scale = prices(500L, 800L);
        Long custom;
        Map<Integer, Frozen> frozen = new HashMap<>();
        long[] parts = new long[12];
        long unallocated;
        LocalDate today = TODAY;

        Builder member(Subject value) {
            member = value;
            return this;
        }

        Builder scale(Scale value) {
            scale = value;
            return this;
        }

        Builder custom(Long value) {
            custom = value;
            return this;
        }

        Builder frozen(int month, long amount, DueOrigin origin) {
            frozen.put(month, new Frozen(amount, origin));
            return this;
        }

        Builder paid(int month, long amount) {
            parts[month] = amount;
            return this;
        }

        Builder unallocated(long amount) {
            unallocated = amount;
            return this;
        }

        Builder today(String date) {
            today = LocalDate.parse(date);
            return this;
        }

        Builder year(int value) {
            fiscalYear = value;
            return this;
        }

        Result run() {
            return DueCalculator.compute(
                    new Input(fiscalYear, member, scale, custom, frozen, parts, unallocated, today));
        }
    }

    private static Builder in() {
        return new Builder();
    }

    private static List<MonthState> states(Result result) {
        return result.months().stream().map(DueCalculator.Month::state).toList();
    }

    // ------------------------------------------------------------------ montant d'un mois (R-01)

    @Test
    void monthAmountComesFromTheCategoryOfTheMember() {
        var result = in().run();

        assertThat(result.months().get(0).due()).isEqualTo(500L);
        assertThat(result.due()).isEqualTo(6000L);
        var active = in().member(new Subject(MemberCategory.ACTIVE_MEMBER, SINCE_SEPTEMBER, null, null))
                .run();
        assertThat(active.months().get(0).due()).isEqualTo(800L);
    }

    @Test
    void frozenMonthBeatsCustomAmountAndCategory() {
        var result = in().custom(300L).frozen(0, 450, DueOrigin.SCALE).run();

        assertThat(result.months().get(0).due()).isEqualTo(450L);
        assertThat(result.months().get(1).due()).isEqualTo(300L);
        assertThat(in().scale(prices(500L, 800L)).run().months().get(1).due()).isEqualTo(500L);
    }

    @Test
    void memberWithoutCategoryHasNoAmount() {
        var result = in().member(new Subject(null, SINCE_SEPTEMBER, null, null)).run();

        assertThat(result.months().get(0).due()).isNull();
        assertThat(result.status()).isEqualTo(DueStatus.UNKNOWN_AMOUNT);
        assertThat(result.dueMonths()).isEmpty();
    }

    @Test
    void categoryWithoutAmountInTheScaleIsToBeConfirmed() {
        var result = in().scale(prices(null, 800L)).run();

        assertThat(result.months().get(0).due()).isNull();
        assertThat(result.status()).isEqualTo(DueStatus.UNKNOWN_AMOUNT);
        assertThat(in().member(new Subject(MemberCategory.ACTIVE_MEMBER, SINCE_SEPTEMBER, null, null))
                        .scale(prices(null, 800L))
                        .run()
                        .status())
                .isEqualTo(DueStatus.LATE);
    }

    @Test
    void noScaleMeansNoAmountAndNoLateness() {
        var result = in().scale(null).run();

        assertThat(result.status()).isEqualTo(DueStatus.UNKNOWN_AMOUNT);
        assertThat(result.remainingDue()).isZero();
        assertThat(states(result)).containsOnly(MonthState.UPCOMING);
    }

    // ------------------------------------------------------------------ états d'un mois

    @Test
    void sixStatesOfAMonth() {
        var result = in().member(new Subject(MemberCategory.STUDENT, LocalDate.parse("2026-10-15"), null, null))
                .paid(1, 500)
                .paid(2, 200)
                .frozen(3, 0, DueOrigin.EXEMPT)
                .run();

        assertThat(states(result))
                .containsExactly(
                        MonthState.NOT_OWED, // septembre : avant l'adhésion
                        MonthState.PAID, // octobre
                        MonthState.PARTIAL, // novembre : 200 sur 500
                        MonthState.EXEMPT, // décembre : figé exempté
                        MonthState.UPCOMING,
                        MonthState.UPCOMING,
                        MonthState.UPCOMING,
                        MonthState.UPCOMING,
                        MonthState.UPCOMING,
                        MonthState.UPCOMING,
                        MonthState.UPCOMING,
                        MonthState.UPCOMING);
        assertThat(in().run().months().get(0).state()).isEqualTo(MonthState.DUE);
    }

    @Test
    void monthBecomesDueTheDayAfterTheGracePeriod() {
        // Décembre : 1er décembre + 30 jours = 31 décembre.
        assertThat(in().today("2026-12-31").run().months().get(3).state()).isEqualTo(MonthState.UPCOMING);
        assertThat(in().today("2027-01-01").run().months().get(3).state()).isEqualTo(MonthState.DUE);
    }

    @Test
    void remainingOfAPartialMonthIsTheDifference() {
        var result = in().paid(0, 200).run();

        var first = result.months().get(0);
        assertThat(first.state()).isEqualTo(MonthState.PARTIAL);
        assertThat(first.paid()).isEqualTo(200L);
        assertThat(first.remaining()).isEqualTo(300L);
    }

    // ------------------------------------------------------------------ statuts du membre

    @Test
    void fiveStatuses() {
        assertThat(in().paid(0, 500).paid(1, 500).paid(2, 500).run().status()).isEqualTo(DueStatus.UP_TO_DATE);
        assertThat(in().paid(0, 200).run().status()).isEqualTo(DueStatus.PARTIAL);
        assertThat(in().run().status()).isEqualTo(DueStatus.LATE);
        assertThat(in().member(new Subject(STUDENT, SINCE_SEPTEMBER, null, SINCE_SEPTEMBER))
                        .run()
                        .status())
                .isEqualTo(DueStatus.EXEMPT);
        assertThat(in().member(new Subject(null, SINCE_SEPTEMBER, null, null))
                        .run()
                        .status())
                .isEqualTo(DueStatus.UNKNOWN_AMOUNT);
    }

    private static final MemberCategory STUDENT = MemberCategory.STUDENT;

    @Test
    void partialMonthNotYetDueDoesNotMakeTheMemberPartial() {
        // Décembre n'est pas échu : un paiement partiel dessus, tout le reste payé, laisse « À jour ».
        var result = in().paid(0, 500).paid(1, 500).paid(2, 500).paid(3, 100).run();

        assertThat(result.months().get(3).state()).isEqualTo(MonthState.PARTIAL);
        assertThat(result.status()).isEqualTo(DueStatus.UP_TO_DATE);
        assertThat(result.remainingDue()).isZero();
    }

    @Test
    void remainingDueIsTheSumOfDueMonths() {
        var result = in().paid(0, 500).run();

        assertThat(result.dueMonths()).containsExactly(1, 2);
        assertThat(result.expectedToDate()).isEqualTo(1500L);
        assertThat(result.remainingDue()).isEqualTo(1000L);
        assertThat(result.paid()).isEqualTo(500L);
    }

    @Test
    void monthPaidInAdvanceWithAGapLeavesTheEarlierMonthDue() {
        // US1-4 et US1-5 : février payé d'avance, novembre toujours dû ; « payé jusqu'à » s'arrête à octobre.
        var result = in().paid(0, 500).paid(1, 500).paid(5, 500).run();

        assertThat(result.months().get(2).state()).isEqualTo(MonthState.DUE);
        assertThat(result.months().get(5).state()).isEqualTo(MonthState.PAID);
        assertThat(result.paidThrough()).isEqualTo(1);
        assertThat(result.status()).isEqualTo(DueStatus.LATE);
    }

    // ------------------------------------------------------------------ adhésion et départ

    @Test
    void monthsOutsideTheMembershipAreNotOwed() {
        var member =
                new Subject(MemberCategory.STUDENT, LocalDate.parse("2026-11-20"), LocalDate.parse("2027-02-10"), null);
        var result = in().member(member).run();

        assertThat(states(result).subList(0, 2)).containsOnly(MonthState.NOT_OWED);
        assertThat(states(result).get(2)).isEqualTo(MonthState.DUE);
        assertThat(states(result).subList(6, 12)).containsOnly(MonthState.NOT_OWED);
        assertThat(result.months().get(0).due()).isZero();
        assertThat(result.dueMonths()).containsExactly(2);
    }

    @Test
    void aMemberWhoJoinsAfterTheYearOwesNothing() {
        var result = in().member(new Subject(STUDENT, LocalDate.parse("2027-10-01"), null, null))
                .run();

        assertThat(states(result)).containsOnly(MonthState.NOT_OWED);
        assertThat(result.status()).isEqualTo(DueStatus.UP_TO_DATE);
    }

    @Test
    void paidMonthOutsideTheMembershipIsKept() {
        var member = new Subject(STUDENT, LocalDate.parse("2026-11-20"), null, null);
        var result = in().member(member).paid(0, 500).run();

        assertThat(result.months().get(0).state()).isEqualTo(MonthState.PAID);
    }

    // ------------------------------------------------------------------ exemption

    @Test
    void exemptionCoversUnsettledMonthsOfItsYearAndKeepsThePaidOnes() {
        var member = new Subject(STUDENT, SINCE_SEPTEMBER, null, LocalDate.parse("2026-11-10"));
        var result = in().member(member)
                .paid(0, 500)
                .paid(1, 200)
                .frozen(1, 500, DueOrigin.SCALE)
                .run();

        assertThat(states(result).subList(0, 4))
                .containsExactly(MonthState.PAID, MonthState.EXEMPT, MonthState.EXEMPT, MonthState.EXEMPT);
        // La part déjà versée d'un mois exempté reste comptée ; le reste n'est plus dû.
        assertThat(result.months().get(1).paid()).isEqualTo(200L);
        assertThat(result.months().get(1).remaining()).isZero();
        assertThat(result.status()).isEqualTo(DueStatus.EXEMPT);
        assertThat(result.remainingDue()).isZero();
        assertThat(result.paid()).isEqualTo(700L);
    }

    @Test
    void exemptionOfThisYearDoesNotTouchThePreviousYear() {
        // US4-7 : exempté depuis l'exercice 2026, on consulte 2025 (douze mois échus, aucun payé).
        var member = new Subject(STUDENT, LocalDate.parse("2025-01-01"), null, LocalDate.parse("2026-11-10"));
        var previous = in().member(member).year(2025).run();

        assertThat(states(previous)).containsOnly(MonthState.DUE);
        assertThat(previous.status()).isEqualTo(DueStatus.LATE);
        var current = in().member(member).run();
        assertThat(current.status()).isEqualTo(DueStatus.EXEMPT);
        var next = in().member(member).year(2027).today("2027-12-19").run();
        assertThat(next.status()).isEqualTo(DueStatus.EXEMPT);
    }

    @Test
    void yearWhereAllMonthsAreFrozenExemptIsExempt() {
        var builder = in();
        for (int i = 0; i < 12; i++) {
            builder.frozen(i, 0, DueOrigin.EXEMPT);
        }

        assertThat(builder.run().status()).isEqualTo(DueStatus.EXEMPT);
    }

    @Test
    void legacyCustomAmountOfZeroReadsAsExempt() {
        var result = in().custom(0L).run();

        assertThat(states(result)).containsOnly(MonthState.EXEMPT);
        assertThat(result.status()).isEqualTo(DueStatus.EXEMPT);
    }

    // ------------------------------------------------------------------ paiements sans parts (R-04)

    @Test
    void unallocatedPaymentSettlesTheOldestMonthsFirst() {
        // Un paiement écrit par l'API N-1 : 700 MRU sans parts, comptés dès la lecture.
        var result = in().unallocated(700).run();

        assertThat(result.months().get(0).state()).isEqualTo(MonthState.PAID);
        assertThat(result.months().get(1).state()).isEqualTo(MonthState.PARTIAL);
        assertThat(result.months().get(1).paid()).isEqualTo(200L);
        assertThat(result.paid()).isEqualTo(700L);
        assertThat(result.unallocated()).isZero();
    }

    @Test
    void unallocatedMoneyWithoutKnownAmountStaysUnallocated() {
        var result = in().scale(null).unallocated(700).run();

        assertThat(result.unallocated()).isEqualTo(700L);
        assertThat(result.status()).isEqualTo(DueStatus.UNKNOWN_AMOUNT);
    }

    @Test
    void surplusBeyondAugustStaysUnallocated() {
        var result = in().unallocated(6500).run();

        assertThat(states(result)).containsOnly(MonthState.PAID);
        assertThat(result.unallocated()).isEqualTo(500L);
    }
}
