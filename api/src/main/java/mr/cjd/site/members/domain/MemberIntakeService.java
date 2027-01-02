package mr.cjd.site.members.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import mr.cjd.site.cashbook.api.CashIntake;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.members.api.MemberIntake;
import mr.cjd.site.members.infra.DuePaymentMonthRepository;
import mr.cjd.site.members.infra.DuePaymentRepository;
import mr.cjd.site.members.infra.DueRepository;
import mr.cjd.site.members.infra.DueScaleAmountRepository;
import mr.cjd.site.members.infra.DueScaleRepository;
import mr.cjd.site.members.infra.MemberRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Implémentation de {@link MemberIntake} : toujours dans la transaction de l'appelant (SPEC 038, FR-002). */
@Service
@Transactional(propagation = Propagation.MANDATORY)
class MemberIntakeService implements MemberIntake {

    private final MemberRepository members;
    private final DueRepository dues;
    private final DueScaleRepository scales;
    private final DueScaleAmountRepository scaleAmounts;
    private final DuePaymentRepository payments;
    private final DuePaymentMonthRepository paymentMonths;
    private final DueFreezer freezer;
    private final CashIntake cash;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    MemberIntakeService(
            MemberRepository members,
            DueRepository dues,
            DueScaleRepository scales,
            DueScaleAmountRepository scaleAmounts,
            DuePaymentRepository payments,
            DuePaymentMonthRepository paymentMonths,
            DueFreezer freezer,
            CashIntake cash,
            JdbcTemplate jdbc,
            Clock clock) {
        this.members = members;
        this.dues = dues;
        this.scales = scales;
        this.scaleAmounts = scaleAmounts;
        this.payments = payments;
        this.paymentMonths = paymentMonths;
        this.freezer = freezer;
        this.cash = cash;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** Part d'un versement dans un exercice : mois couverts (0 = septembre) et montant de chacun. */
    record Share(int fiscalYear, List<DueService.Part> months) {

        long amount() {
            return months.stream().mapToLong(DueService.Part::amount).sum();
        }
    }

    @Override
    public UUID register(NewMember member, UUID author) {
        var fields = new Member.Fields(
                member.name(), member.phone(), null, member.joinedOn(), null, MemberCategory.ACTIVE_MEMBER);
        return members.saveAndFlush(Member.imported(fields, member.number(), author, clock.instant()))
                .getId();
    }

    @Override
    public void continueNumbers() {
        jdbc.queryForObject(
                "select setval('member_number_seq', greatest((select coalesce(max(member_number), 1) from member),"
                        + " (select last_value from member_number_seq)))",
                Long.class);
    }

    @Override
    public int recordInstallments(
            List<Installments> installments,
            long monthlyAmount,
            UUID accountId,
            LocalDate provisionalDate,
            UUID author) {
        var plans = new ArrayList<List<List<Share>>>();
        var years = new TreeSet<Integer>();
        for (var member : installments) {
            var plan = spread(member.joinedOn(), member.amounts(), monthlyAmount);
            plan.forEach(shares -> shares.forEach(s -> years.add(s.fiscalYear())));
            plans.add(plan);
            // Sans aucun versement, les mois restent dus : leur exercice a aussi son barème.
            for (int year = FiscalYear.of(member.joinedOn()).start();
                    year <= FiscalYear.of(provisionalDate).start();
                    year++) {
                years.add(year);
            }
        }
        years.forEach(year -> createScale(year, monthlyAmount, author));
        int count = 0;
        for (int i = 0; i < plans.size(); i++) {
            var memberId = installments.get(i).memberId();
            var covered = new TreeSet<Integer>();
            for (var shares : plans.get(i)) {
                var group = shares.size() > 1 ? UUID.randomUUID() : null;
                for (var share : shares) {
                    recordShare(memberId, share, group, accountId, provisionalDate, author);
                    covered.add(share.fiscalYear());
                    count++;
                }
            }
            if (!covered.isEmpty()) {
                var member = members.findById(memberId).orElseThrow();
                covered.forEach(year -> freezer.settlePayments(member, year));
            }
        }
        return count;
    }

    /** Un versement remplit les mois l'un après l'autre ; le suivant reprend là où il s'est arrêté (R-04). */
    static List<List<Share>> spread(LocalDate joinedOn, List<Long> amounts, long monthlyAmount) {
        var plan = new ArrayList<List<Share>>();
        var month = joinedOn.withDayOfMonth(1);
        long room = monthlyAmount;
        for (long amount : amounts) {
            var byYear = new TreeMap<Integer, List<DueService.Part>>();
            long left = amount;
            while (left > 0) {
                long take = Math.min(left, room);
                int index = (month.getMonthValue() + 3) % 12;
                byYear.computeIfAbsent(FiscalYear.of(month).start(), y -> new ArrayList<>())
                        .add(new DueService.Part(index, take));
                left -= take;
                room -= take;
                if (room == 0) {
                    month = month.plusMonths(1);
                    room = monthlyAmount;
                }
            }
            if (!byYear.isEmpty()) {
                plan.add(byYear.entrySet().stream()
                        .map(e -> new Share(e.getKey(), e.getValue()))
                        .toList());
            }
        }
        return plan;
    }

    private void createScale(int fiscalYear, long monthlyAmount, UUID author) {
        DueService.requireYear(fiscalYear);
        var scale = new DueScale(fiscalYear);
        scale.set(monthlyAmount, DueCalculator.DEFAULT_GRACE_DAYS, author, clock.instant());
        scales.saveAndFlush(scale);
        // Les autres catégories restent à confirmer par le bureau.
        scaleAmounts.saveAndFlush(new DueScaleAmount(fiscalYear, MemberCategory.ACTIVE_MEMBER, monthlyAmount));
    }

    private void recordShare(
            UUID memberId, Share share, UUID group, UUID accountId, LocalDate provisionalDate, UUID author) {
        dues.createIfMissing(memberId, share.fiscalYear());
        var due = dues.findByMemberIdAndFiscalYear(memberId, share.fiscalYear()).orElseThrow();
        // Libellé sans donnée personnelle, comme un encaissement ordinaire (SPEC 014, FR-007).
        var label = "Cotisation " + new FiscalYear(share.fiscalYear()).label();
        var transaction = cash.due(accountId, provisionalDate, share.amount(), label, group, author);
        var payment = payments.saveAndFlush(
                new DuePayment(due.getId(), transaction, share.amount(), provisionalDate, author, clock.instant()));
        // Le reçu n'est numéroté qu'à la confirmation de la date (FR-025).
        share.months()
                .forEach(part -> paymentMonths.save(new DuePaymentMonth(payment.getId(), part.month(), part.amount())));
        paymentMonths.flush();
    }
}
