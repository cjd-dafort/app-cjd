package mr.cjd.site.members.domain;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import mr.cjd.site.cashbook.api.FiscalYear;

/**
 * Calcul d'un exercice pour un membre (FR-003, FR-004, research R-01), sans base : douze mois de septembre à août.
 *
 * <p>Montant d'un mois, dans cet ordre : hors période d'adhésion → non concerné ; exemption couvrant l'exercice, si le
 * mois n'est pas soldé → exempté ; mois figé ; mensualité particulière ; montant de la catégorie ; sinon inconnu. Les
 * paiements sans parts sont répartis du mois le plus ancien au plus récent dès qu'un montant est connu (R-04).
 */
public final class DueCalculator {

    public static final int MONTHS = 12;
    /** Délai proposé quand l'exercice n'a pas de barème : un mois est dû 30 jours après son 1er jour. */
    public static final int DEFAULT_GRACE_DAYS = 30;

    private DueCalculator() {}

    /** Ce que le calcul sait du membre. */
    public record Subject(MemberCategory category, LocalDate joinedOn, LocalDate leftAt, LocalDate exemptSince) {

        public static Subject of(Member member) {
            return new Subject(member.getCategory(), member.getJoinedOn(), member.getLeftAt(), member.getExemptSince());
        }
    }

    /** Barème d'un exercice : montant par catégorie (absent = à confirmer) et délai de paiement. */
    public record Scale(Map<MemberCategory, Long> amounts, int graceDays) {}

    /** Mois figé : montant et origine. */
    public record Frozen(long amount, DueOrigin origin) {}

    /**
     * Entrées du calcul. {@code parts} : somme des parts actives par mois (12 valeurs) ; {@code unallocated} : reste des
     * paiements actifs sans part.
     */
    public record Input(
            int fiscalYear,
            Subject member,
            Scale scale,
            Long customAmount,
            Map<Integer, Frozen> frozen,
            long[] parts,
            long unallocated,
            LocalDate today) {}

    /** Un mois : {@code due} nul si le montant est inconnu ; {@code overdue} : le délai de paiement est passé. */
    public record Month(MonthState state, Long due, long paid, long remaining, boolean overdue) {}

    public record Result(
            List<Month> months,
            DueStatus status,
            long due,
            long paid,
            long remaining,
            long expectedToDate,
            long remainingDue,
            Integer paidThrough,
            List<Integer> dueMonths,
            long unallocated) {}

    public static Result compute(Input in) {
        var start = new FiscalYear(in.fiscalYear()).firstDay();
        int grace = in.scale() == null ? DEFAULT_GRACE_DAYS : in.scale().graceDays();
        var subject = in.member();
        int joinedIndex =
                (int) ChronoUnit.MONTHS.between(start, subject.joinedOn().withDayOfMonth(1));
        int leftIndex = subject.leftAt() == null
                ? MONTHS
                : (int) ChronoUnit.MONTHS.between(start, subject.leftAt().withDayOfMonth(1));
        boolean exemptYear = subject.exemptSince() != null
                && in.fiscalYear() >= FiscalYear.of(subject.exemptSince()).start();

        var amounts = new Long[MONTHS];
        var kind = new MonthState[MONTHS];
        boolean[] overdue = new boolean[MONTHS];
        for (int i = 0; i < MONTHS; i++) {
            var first = start.plusMonths(i);
            overdue[i] = in.today().isAfter(first.plusDays(grace));
            long part = in.parts()[i];
            if ((i < joinedIndex || i > leftIndex) && part == 0) {
                kind[i] = MonthState.NOT_OWED;
                continue;
            }
            var frozen = in.frozen().get(i);
            Long base = frozen != null
                    ? Long.valueOf(frozen.amount())
                    : in.customAmount() != null && in.customAmount() > 0
                            ? in.customAmount()
                            : in.scale() == null || subject.category() == null
                                    ? null
                                    : in.scale().amounts().get(subject.category());
            boolean frozenExempt = frozen != null && frozen.origin() == DueOrigin.EXEMPT;
            // Mensualité particulière à 0 (héritage de la 014) : lue comme une exemption de l'exercice.
            boolean zeroCustom = in.customAmount() != null && in.customAmount() == 0;
            boolean settled = base != null && base > 0 && part >= base && !frozenExempt;
            if (frozenExempt || ((exemptYear || zeroCustom) && !settled)) {
                kind[i] = MonthState.EXEMPT;
            }
            amounts[i] = base;
        }

        // Paiements sans parts : du plus ancien au plus récent, sur les mois dont le montant est connu.
        var paid = in.parts().clone();
        long left = in.unallocated();
        for (int i = 0; i < MONTHS && left > 0; i++) {
            if (kind[i] != null || amounts[i] == null || amounts[i] <= paid[i]) {
                continue;
            }
            long take = Math.min(left, amounts[i] - paid[i]);
            paid[i] += take;
            left -= take;
        }

        var months = new ArrayList<Month>(MONTHS);
        var dueMonths = new ArrayList<Integer>();
        long due = 0;
        long paidTotal = 0;
        long remaining = 0;
        long expectedToDate = 0;
        long remainingDue = 0;
        boolean unknownOverdue = false;
        boolean anyKnown = false;
        boolean anyConcerned = false;
        boolean allExempt = true;
        DueStatus firstOverdue = null;
        for (int i = 0; i < MONTHS; i++) {
            var state = kind[i];
            if (state == MonthState.NOT_OWED) {
                months.add(new Month(MonthState.NOT_OWED, 0L, 0, 0, false));
                continue;
            }
            anyConcerned = true;
            paidTotal += paid[i];
            if (state == MonthState.EXEMPT) {
                months.add(new Month(MonthState.EXEMPT, paid[i], paid[i], 0, overdue[i]));
                continue;
            }
            allExempt = false;
            var amount = amounts[i];
            if (amount == null) {
                unknownOverdue |= overdue[i];
                months.add(new Month(MonthState.UPCOMING, null, paid[i], 0, overdue[i]));
                continue;
            }
            anyKnown = true;
            long rest = Math.max(0, amount - paid[i]);
            state = rest == 0
                    ? MonthState.PAID
                    : paid[i] > 0 ? MonthState.PARTIAL : overdue[i] ? MonthState.DUE : MonthState.UPCOMING;
            months.add(new Month(state, amount, paid[i], rest, overdue[i]));
            due += amount;
            remaining += rest;
            if (overdue[i]) {
                expectedToDate += amount;
                remainingDue += rest;
                if (rest > 0) {
                    dueMonths.add(i);
                    if (firstOverdue == null) {
                        firstOverdue = paid[i] > 0 ? DueStatus.PARTIAL : DueStatus.LATE;
                    }
                }
            }
        }

        DueStatus status;
        if (exemptYear || (anyConcerned && allExempt)) {
            status = DueStatus.EXEMPT;
        } else if (unknownOverdue || (anyConcerned && !anyKnown)) {
            status = DueStatus.UNKNOWN_AMOUNT;
        } else if (remainingDue == 0) {
            status = DueStatus.UP_TO_DATE;
        } else {
            status = firstOverdue;
        }

        Integer paidThrough = null;
        for (int i = 0; i < MONTHS; i++) {
            var state = months.get(i).state();
            if (state == MonthState.PAID) {
                paidThrough = i;
            } else if (state != MonthState.NOT_OWED && state != MonthState.EXEMPT) {
                break;
            }
        }
        return new Result(
                List.copyOf(months),
                status,
                due,
                paidTotal,
                remaining,
                expectedToDate,
                remainingDue,
                paidThrough,
                List.copyOf(dueMonths),
                left);
    }
}
