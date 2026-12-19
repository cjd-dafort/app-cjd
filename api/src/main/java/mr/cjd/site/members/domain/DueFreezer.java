package mr.cjd.site.members.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.members.infra.DueMonthRepository;
import mr.cjd.site.members.infra.DuePaymentMonthRepository;
import mr.cjd.site.members.infra.DueRepository;
import mr.cjd.site.members.infra.DueScaleRepository;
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
    private final DueScaleRepository scales;
    private final DuePaymentMonthRepository paymentMonths;
    private final DueLoader loader;
    private final Clock clock;

    DueFreezer(
            MemberRepository members,
            DueRepository dues,
            DueMonthRepository dueMonths,
            DueScaleRepository scales,
            DuePaymentMonthRepository paymentMonths,
            DueLoader loader,
            Clock clock) {
        this.members = members;
        this.dues = dues;
        this.dueMonths = dueMonths;
        this.scales = scales;
        this.paymentMonths = paymentMonths;
        this.loader = loader;
        this.clock = clock;
    }

    /**
     * Verrous d'un changement de fiche ou de mensualité, à prendre avant toute lecture : barèmes puis membre, dans le même
     * ordre que l'encaissement. Sans eux, un encaissement simultané verrait un mois figé que ce changement libère.
     */
    void lockForChange(java.util.UUID memberId) {
        scales.findAllForShare();
        members.lockForUpdate(memberId).orElseThrow(() -> MemberErrors.notFound("Membre"));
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

    /**
     * Avant un changement de catégorie : l'exercice courant, ceux du membre qui ont une cotisation, et chaque exercice
     * passé qui a un barème depuis son adhésion (ses mois dus sans aucun paiement n'ont encore rien d'écrit en base).
     */
    void beforeCategoryChange(Member member) {
        var years = new java.util.TreeSet<Integer>();
        dues.findByMemberId(member.getId()).forEach(d -> years.add(d.getFiscalYear()));
        int joined =
                mr.cjd.site.cashbook.api.FiscalYear.of(member.getJoinedOn()).start();
        scales.findAll().stream()
                .map(DueScale::getFiscalYear)
                .filter(year -> year >= joined && year < currentYear())
                .forEach(years::add);
        years.add(currentYear());
        years.forEach(year -> beforeMemberChange(member, year));
    }

    /**
     * Autour d'un encaissement : écrit les parts qui manquent aux anciens paiements et fige les mois échus ou payés. Ne
     * défige rien, pour que le dû reste celui que l'écran affiche.
     */
    void settlePayments(Member member, int fiscalYear) {
        var data = loader.load(
                fiscalYear,
                dues.findByMemberIdAndFiscalYear(member.getId(), fiscalYear)
                        .map(List::of)
                        .orElse(List.of()));
        settle(member, data, false);
        dueMonths.flush();
    }

    /**
     * Retrait ordinaire de l'exemption (R-06) : de l'exercice de la pose à aujourd'hui, les mois non soldés antérieurs au
     * mois courant restent « Exempté » pour de bon ; les suivants redeviennent calculés.
     */
    void endExemption(Member member) {
        int current = currentYear();
        int currentMonth = (int) java.time.temporal.ChronoUnit.MONTHS.between(
                new mr.cjd.site.cashbook.api.FiscalYear(current).firstDay(),
                LocalDate.now(clock).withDayOfMonth(1));
        int first =
                mr.cjd.site.cashbook.api.FiscalYear.of(member.getExemptSince()).start();
        for (int year = first; year <= current; year++) {
            beforeMemberChange(member, year);
            var found = dues.findByMemberIdAndFiscalYear(member.getId(), year).orElse(null);
            var data = loader.load(year, found == null ? List.of() : List.of(found));
            var rows = DueCalculator.compute(loader.input(member, data, LocalDate.now(clock), true, false))
                    .months();
            if (found != null) {
                releaseLegacyExemption(found, year == current ? currentMonth : DueCalculator.MONTHS);
            }
            int end = year == current ? currentMonth : DueCalculator.MONTHS;
            for (int i = 0; i < end; i++) {
                if (rows.get(i).state() != MonthState.EXEMPT) {
                    continue;
                }
                if (found == null) {
                    found = dues.saveAndFlush(new Due(member.getId(), year));
                }
                // La part déjà versée d'un mois partiel reste encaissée : c'est tout ce qui était dû.
                dueMonths.save(
                        new DueMonth(found.getId(), i, rows.get(i).paid(), DueOrigin.EXEMPT, member.getCategory()));
            }
        }
        dueMonths.flush();
    }

    /** Retrait « posée par erreur » : seuls les mois repris de l'ancienne mensualité à 0 sont à libérer. */
    void cancelExemption(Member member) {
        dues.findByMemberIdAndFiscalYear(member.getId(), currentYear())
                .ifPresent(due -> releaseLegacyExemption(due, 0));
    }

    /** Mensualité à 0 (SPEC 014, reprise par la V022) : retirée, ses mois exemptés à partir de {@code from} libérés. */
    void releaseLegacyExemption(Due due, int from) {
        if (due.getCustomAmount() == null || due.getCustomAmount() != 0) {
            return;
        }
        due.clearException();
        dues.flush();
        dueMonths.findByDueIdIn(List.of(due.getId())).stream()
                .filter(m -> m.getOrigin() == DueOrigin.EXEMPT && m.getMonth() >= from)
                .forEach(dueMonths::delete);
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
