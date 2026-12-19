package mr.cjd.site.members.domain;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import mr.cjd.site.cashbook.api.DueIncomes;
import mr.cjd.site.members.infra.DueMonthRepository;
import mr.cjd.site.members.infra.DuePaymentMonthRepository;
import mr.cjd.site.members.infra.DuePaymentRepository;
import mr.cjd.site.members.infra.DueScaleAmountRepository;
import mr.cjd.site.members.infra.DueScaleRepository;
import org.springframework.stereotype.Component;

/** Lit ce qu'il faut pour calculer un exercice : une lecture par table, pas une par membre. */
@Component
class DueLoader {

    /** Paiement non annulé, avec ses parts par mois. */
    record ActivePayment(UUID id, long amount, long[] parts) {

        long allocated() {
            return Arrays.stream(parts).sum();
        }
    }

    record YearData(
            int fiscalYear,
            DueScale scale,
            Map<MemberCategory, Long> amounts,
            Map<UUID, Due> dues,
            Map<UUID, Map<Integer, DueCalculator.Frozen>> frozen,
            Map<UUID, List<ActivePayment>> payments) {}

    private final DueScaleRepository scales;
    private final DueScaleAmountRepository scaleAmounts;
    private final DueMonthRepository dueMonths;
    private final DuePaymentRepository payments;
    private final DuePaymentMonthRepository paymentMonths;
    private final DueIncomes incomes;

    DueLoader(
            DueScaleRepository scales,
            DueScaleAmountRepository scaleAmounts,
            DueMonthRepository dueMonths,
            DuePaymentRepository payments,
            DuePaymentMonthRepository paymentMonths,
            DueIncomes incomes) {
        this.scales = scales;
        this.scaleAmounts = scaleAmounts;
        this.dueMonths = dueMonths;
        this.payments = payments;
        this.paymentMonths = paymentMonths;
        this.incomes = incomes;
    }

    YearData load(int fiscalYear, List<Due> yearDues) {
        var scale = scales.findById(fiscalYear).orElse(null);
        var amounts = new HashMap<MemberCategory, Long>();
        scaleAmounts.findByFiscalYear(fiscalYear).forEach(a -> amounts.put(a.getCategory(), a.getAmount()));
        var byMember = yearDues.stream().collect(Collectors.toMap(Due::getMemberId, Function.identity()));
        var ids = yearDues.stream().map(Due::getId).toList();
        var frozen = new HashMap<UUID, Map<Integer, DueCalculator.Frozen>>();
        var active = new HashMap<UUID, List<ActivePayment>>();
        if (!ids.isEmpty()) {
            dueMonths
                    .findByDueIdIn(ids)
                    .forEach(m -> frozen.computeIfAbsent(m.getDueId(), k -> new HashMap<>())
                            .put(m.getMonth(), new DueCalculator.Frozen(m.getAmount(), m.getOrigin())));
            var list = payments.findByDueIdIn(ids);
            Set<UUID> cancelled = incomes.cancelled(
                    list.stream().map(DuePayment::getCashTransactionId).toList());
            var live = list.stream()
                    .filter(p -> !cancelled.contains(p.getCashTransactionId()))
                    .toList();
            var parts = new HashMap<UUID, long[]>();
            if (!live.isEmpty()) {
                paymentMonths
                        .findByPaymentIdIn(live.stream().map(DuePayment::getId).toList())
                        .forEach(m -> parts.computeIfAbsent(m.getPaymentId(), k -> new long[DueCalculator.MONTHS])[
                                        m.getMonth()] +=
                                m.getAmount());
            }
            // Ordre chronologique : la répartition d'un paiement sans parts commence par le plus ancien.
            live.stream()
                    .sorted(Comparator.comparing(DuePayment::getPaidOn)
                            .thenComparing(DuePayment::getRecordedAt)
                            .thenComparing(DuePayment::getId))
                    .forEach(p -> active.computeIfAbsent(p.getDueId(), k -> new ArrayList<>())
                            .add(new ActivePayment(
                                    p.getId(),
                                    p.getAmount(),
                                    parts.getOrDefault(p.getId(), new long[DueCalculator.MONTHS]))));
        }
        return new YearData(fiscalYear, scale, amounts, byMember, frozen, active);
    }

    /**
     * Entrée du calcul pour un membre. {@code withExemption} faux ignore l'exemption (vrais montants, pour figer) ;
     * {@code withUnallocated} faux ne répartit pas les paiements sans parts (pour les écrire).
     */
    DueCalculator.Input input(
            Member member, YearData data, LocalDate today, boolean withExemption, boolean withUnallocated) {
        var due = data.dues().get(member.getId());
        var parts = new long[DueCalculator.MONTHS];
        long unallocated = 0;
        if (due != null) {
            for (var payment : data.payments().getOrDefault(due.getId(), List.of())) {
                for (int i = 0; i < parts.length; i++) {
                    parts[i] += payment.parts()[i];
                }
                unallocated += payment.amount() - payment.allocated();
            }
        }
        var scale = data.scale() == null
                ? null
                : new DueCalculator.Scale(data.amounts(), data.scale().getGraceDays());
        var subject = DueCalculator.Subject.of(member);
        if (!withExemption) {
            subject = new DueCalculator.Subject(subject.category(), subject.joinedOn(), subject.leftAt(), null);
        }
        return new DueCalculator.Input(
                data.fiscalYear(),
                subject,
                scale,
                due == null ? null : due.getCustomAmount(),
                due == null ? Map.of() : data.frozen().getOrDefault(due.getId(), Map.of()),
                parts,
                withUnallocated ? unallocated : 0,
                today);
    }
}
