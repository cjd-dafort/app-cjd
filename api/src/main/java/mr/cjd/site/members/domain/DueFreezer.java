package mr.cjd.site.members.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.members.infra.DueMonthRepository;
import mr.cjd.site.members.infra.DuePaymentMonthRepository;
import mr.cjd.site.members.infra.DueRepository;
import mr.cjd.site.members.infra.MemberRepository;
import org.springframework.stereotype.Component;

/**
 * Protège les mois déjà dus ou payés avant un changement (research R-02, FR-006) : écrit les parts des paiements sans
 * parts, fige les mois échus à leur vrai montant, défige les mois à venir sans paiement. S'appelle toujours dans la
 * transaction du changement.
 */
@Component
class DueFreezer {

    private final MemberRepository members;
    private final DueRepository dues;
    private final DueMonthRepository dueMonths;
    private final DuePaymentMonthRepository paymentMonths;
    private final DueLoader loader;
    private final Clock clock;

    DueFreezer(
            MemberRepository members,
            DueRepository dues,
            DueMonthRepository dueMonths,
            DuePaymentMonthRepository paymentMonths,
            DueLoader loader,
            Clock clock) {
        this.members = members;
        this.dues = dues;
        this.dueMonths = dueMonths;
        this.paymentMonths = paymentMonths;
        this.loader = loader;
        this.clock = clock;
    }

    /** Avant un changement de barème d'un exercice : tous les membres concernés. */
    void beforeScaleChange(int fiscalYear) {
        var yearDues = dues.findByFiscalYear(fiscalYear);
        var data = loader.load(fiscalYear, yearDues);
        for (var member : concerned(yearDues)) {
            settle(member, data, true);
        }
        dueMonths.flush();
    }

    /** Membres d'un exercice : les membres actifs, et les anciens qui y ont une cotisation. */
    List<Member> concerned(List<Due> yearDues) {
        var concerned = new ArrayList<>(members.findByStatusOrderBySearchKeyAsc(MemberStatus.ACTIVE));
        var known = concerned.stream().map(Member::getId).collect(java.util.stream.Collectors.toSet());
        var others = yearDues.stream()
                .map(Due::getMemberId)
                .filter(id -> !known.contains(id))
                .toList();
        if (!others.isEmpty()) {
            concerned.addAll(members.findAllById(others));
        }
        return concerned;
    }

    /** Avant un changement de catégorie, de mensualité particulière ou d'exemption d'un membre. */
    void beforeMemberChange(Member member, int fiscalYear) {
        var data = loader.load(
                fiscalYear,
                dues.findByMemberIdAndFiscalYear(member.getId(), fiscalYear)
                        .map(List::of)
                        .orElse(List.of()));
        settle(member, data, true);
        dueMonths.flush();
    }

    /** Avant un changement de catégorie : les exercices du membre qui ont une cotisation, et l'exercice courant. */
    void beforeCategoryChange(Member member) {
        var years = new java.util.TreeSet<Integer>();
        dues.findByMemberId(member.getId()).forEach(d -> years.add(d.getFiscalYear()));
        years.add(currentYear());
        years.forEach(year -> beforeMemberChange(member, year));
    }

    /** Après un encaissement : les parts du nouveau paiement sont écrites et les mois touchés figés. */
    void afterPayment(Member member, int fiscalYear) {
        var data = loader.load(
                fiscalYear,
                dues.findByMemberIdAndFiscalYear(member.getId(), fiscalYear)
                        .map(List::of)
                        .orElse(List.of()));
        settle(member, data, false);
        dueMonths.flush();
    }

    private int currentYear() {
        return mr.cjd.site.cashbook.api.FiscalYear.of(LocalDate.now(clock)).start();
    }

    private void settle(Member member, DueLoader.YearData data, boolean thaw) {
        var due = data.dues().get(member.getId());
        var today = LocalDate.now(clock);
        if (due != null) {
            writeUnallocated(member, due, data, today);
        }
        // Vrais montants, sans l'exemption : c'est ce que le retrait « posée par erreur » doit retrouver.
        var rows = DueCalculator.compute(loader.input(member, data, today, false, false))
                .months();
        var frozen = due == null
                ? java.util.Map.<Integer, DueCalculator.Frozen>of()
                : data.frozen().getOrDefault(due.getId(), java.util.Map.of());
        for (int i = 0; i < rows.size(); i++) {
            var row = rows.get(i);
            if (row.state() == MonthState.NOT_OWED || frozen.containsKey(i)) {
                if (thaw
                        && due != null
                        && frozen.containsKey(i)
                        && frozen.get(i).origin() != DueOrigin.EXEMPT
                        && !row.overdue()
                        && row.paid() == 0) {
                    dueMonths.deleteById(new DueMonth.Key(due.getId(), (short) i));
                }
                continue;
            }
            // Exempté par une mensualité à 0 (héritage de la 014) : pas de montant à figer.
            if (row.state() == MonthState.EXEMPT || row.due() == null || !(row.overdue() || row.paid() > 0)) {
                continue;
            }
            if (due == null) {
                due = dues.saveAndFlush(new Due(member.getId(), data.fiscalYear()));
            }
            var origin =
                    due.getCustomAmount() != null && due.getCustomAmount() > 0 ? DueOrigin.CUSTOM : DueOrigin.SCALE;
            dueMonths.save(new DueMonth(due.getId(), i, row.due(), origin, member.getCategory()));
        }
    }

    /** Écrit les parts des paiements actifs qui n'en ont pas assez : du plus ancien au plus récent (R-04). */
    private void writeUnallocated(Member member, Due due, DueLoader.YearData data, LocalDate today) {
        var payments = data.payments().getOrDefault(due.getId(), List.of());
        if (payments.stream().allMatch(p -> p.amount() == p.allocated())) {
            return;
        }
        var rows = DueCalculator.compute(loader.input(member, data, today, true, false))
                .months();
        var running = new long[rows.size()];
        for (int i = 0; i < rows.size(); i++) {
            running[i] = rows.get(i).paid();
        }
        for (var payment : payments) {
            long left = payment.amount() - payment.allocated();
            for (int i = 0; i < rows.size() && left > 0; i++) {
                var row = rows.get(i);
                if (row.due() == null || row.state() == MonthState.EXEMPT || row.state() == MonthState.NOT_OWED) {
                    continue;
                }
                long room = row.due() - running[i];
                if (room <= 0) {
                    continue;
                }
                long take = Math.min(left, room);
                payment.parts()[i] += take;
                running[i] += take;
                left -= take;
                paymentMonths.save(new DuePaymentMonth(payment.id(), i, payment.parts()[i]));
            }
        }
        paymentMonths.flush();
    }
}
