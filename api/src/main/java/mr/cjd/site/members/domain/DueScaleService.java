package mr.cjd.site.members.domain;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.members.infra.DueMonthRepository;
import mr.cjd.site.members.infra.DueRepository;
import mr.cjd.site.members.infra.DueScaleAmountRepository;
import mr.cjd.site.members.infra.DueScaleRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Barème d'un exercice (SPEC 022, US3) : un montant par catégorie et un délai de paiement. Une modification ordinaire ne
 * touche que les mois à venir impayés (FR-006) ; « Corriger une erreur » touche aussi les mois dus sans paiement (R-03).
 */
@Service
public class DueScaleService {

    /** Ordre de choix du montant unique encore lu par l'API N-1 (R-10). */
    private static final List<MemberCategory> LEGACY_ORDER = List.of(
            MemberCategory.ACTIVE_MEMBER, MemberCategory.STUDENT, MemberCategory.BOARD, MemberCategory.SUPPORTER);

    private static final int MAX_REASON = 500;

    private final DueScaleRepository scales;
    private final DueScaleAmountRepository scaleAmounts;
    private final DueRepository dues;
    private final DueMonthRepository dueMonths;
    private final DueLoader loader;
    private final DueFreezer freezer;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    DueScaleService(
            DueScaleRepository scales,
            DueScaleAmountRepository scaleAmounts,
            DueRepository dues,
            DueMonthRepository dueMonths,
            DueLoader loader,
            DueFreezer freezer,
            ApplicationEventPublisher events,
            Clock clock) {
        this.scales = scales;
        this.scaleAmounts = scaleAmounts;
        this.dues = dues;
        this.dueMonths = dueMonths;
        this.loader = loader;
        this.freezer = freezer;
        this.events = events;
        this.clock = clock;
    }

    /** Barème lu : {@code version} nulle s'il n'existe pas encore ; montant nul = à confirmer. */
    public record ScaleState(int fiscalYear, int graceDays, Map<MemberCategory, Long> amounts, Integer version) {}

    /** Effet d'une correction : mois qui changent, membres concernés, mois payés ou partiels laissés tels quels. */
    public record CorrectionPreview(int members, int months, int keptMonths, int version) {}

    @Transactional(readOnly = true)
    public ScaleState scale(int fiscalYear) {
        DueService.requireYear(fiscalYear);
        return state(fiscalYear, scales.findById(fiscalYear).orElse(null));
    }

    /** Fixe ou modifie le barème : les mois déjà dus ou payés sont figés avant le changement. */
    @Transactional
    public ScaleState update(
            int fiscalYear, Integer graceDays, Map<MemberCategory, BigDecimal> input, Integer version, UUID admin) {
        DueService.requireYear(fiscalYear);
        int grace = graceDays == null ? DueCalculator.DEFAULT_GRACE_DAYS : graceDays;
        if (grace < 0 || grace > 30) {
            throw MemberErrors.field("graceDays", "Le délai de paiement doit être compris entre 0 et 30 jours");
        }
        var scale = scales.findForUpdate(fiscalYear).orElse(null);
        requireVersion(scale, version);
        var current = amounts(fiscalYear);
        var wanted = validate(input == null ? Map.of() : input, current);
        Integer previousGrace = scale == null ? null : scale.getGraceDays();
        if (scale == null) {
            scale = new DueScale(fiscalYear);
        } else {
            freezer.beforeScaleChange(fiscalYear);
        }
        scale.set(legacyAmount(wanted), grace, admin, clock.instant());
        scale = save(scale);
        wanted.forEach((category, amount) -> scaleAmounts.save(new DueScaleAmount(fiscalYear, category, amount)));
        scaleAmounts.flush();
        log(
                admin,
                "due.scale.updated",
                fiscalYear,
                "Barème " + label(fiscalYear) + " : " + describe(wanted),
                "Exercice " + label(fiscalYear),
                scaleChanges(current, wanted, previousGrace, grace));
        return state(fiscalYear, scale);
    }

    /** Ce que changerait la correction, sans rien écrire. */
    @Transactional(readOnly = true)
    public CorrectionPreview previewCorrection(int fiscalYear, MemberCategory category, BigDecimal amount) {
        DueService.requireYear(fiscalYear);
        requireCategory(category);
        amount("amount", amount);
        var scale = scales.findById(fiscalYear).orElse(null);
        requireAmountSet(scale, fiscalYear, category);
        var yearDues = dues.findByFiscalYear(fiscalYear);
        var data = loader.load(fiscalYear, yearDues);
        var frozen = new HashMap<DueMonth.Key, DueMonth>();
        if (!yearDues.isEmpty()) {
            dueMonths
                    .findByDueIdIn(yearDues.stream().map(Due::getId).toList())
                    .forEach(m -> frozen.put(new DueMonth.Key(m.getDueId(), (short) m.getMonth()), m));
        }
        var today = LocalDate.now(clock);
        var touched = new HashSet<UUID>();
        int months = 0;
        int kept = 0;
        for (var member : freezer.concerned(yearDues)) {
            var due = data.dues().get(member.getId());
            var rows = DueCalculator.compute(loader.input(member, data, today, true, true))
                    .months();
            for (int i = 0; i < rows.size(); i++) {
                var month = due == null ? null : frozen.get(new DueMonth.Key(due.getId(), (short) i));
                boolean ofCategory = month != null
                        ? month.getOrigin() == DueOrigin.SCALE && month.getCategory() == category
                        : member.getCategory() == category && (due == null || due.getCustomAmount() == null);
                if (!ofCategory) {
                    continue;
                }
                switch (rows.get(i).state()) {
                    case DUE, UPCOMING -> {
                        months++;
                        touched.add(member.getId());
                    }
                    case PAID, PARTIAL -> kept++;
                    default -> {
                        // Exempté ou non concerné : rien ne change à l'écran.
                        // (un prix figé sous une exemption est corrigé aussi : il ne reparaît qu'à son annulation.)
                    }
                }
            }
        }
        return new CorrectionPreview(touched.size(), months, kept, scale.getVersion());
    }

    /** « Corriger une erreur » (US3-6) : mois dus sans paiement et mois à venir de la catégorie, motif au journal. */
    @Transactional
    public ScaleState correct(
            int fiscalYear, MemberCategory category, BigDecimal amount, String reason, Integer version, UUID admin) {
        DueService.requireYear(fiscalYear);
        requireCategory(category);
        long value = amount("amount", amount);
        var motive = MemberService.clean("reason", reason, MAX_REASON);
        if (motive == null) {
            throw MemberErrors.field("reason", "Indiquez le motif de la correction");
        }
        var scale = scales.findForUpdate(fiscalYear).orElse(null);
        long previous = requireAmountSet(scale, fiscalYear, category);
        requireVersion(scale, version);
        // Les mois payés ou partiels sont figés à leur montant ; les parts des paiements N-1 sont écrites.
        freezer.beforeScaleChange(fiscalYear);
        var yearDues = dues.findByFiscalYear(fiscalYear);
        var data = loader.load(fiscalYear, yearDues);
        if (!yearDues.isEmpty()) {
            var paid = new HashMap<UUID, long[]>();
            data.payments().forEach((dueId, list) -> {
                var sum = paid.computeIfAbsent(dueId, k -> new long[DueCalculator.MONTHS]);
                list.forEach(p -> {
                    for (int i = 0; i < sum.length; i++) {
                        sum[i] += p.parts()[i];
                    }
                });
            });
            for (var month :
                    dueMonths.findByDueIdIn(yearDues.stream().map(Due::getId).toList())) {
                var sum = paid.get(month.getDueId());
                if (month.getOrigin() == DueOrigin.SCALE
                        && month.getCategory() == category
                        && (sum == null || sum[month.getMonth()] == 0)) {
                    month.set(value, DueOrigin.SCALE);
                }
            }
            dueMonths.flush();
        }
        var wanted = amounts(fiscalYear);
        wanted.put(category, value);
        scaleAmounts.saveAndFlush(new DueScaleAmount(fiscalYear, category, value));
        scale.set(legacyAmount(wanted), scale.getGraceDays(), admin, clock.instant());
        scale = save(scale);
        log(
                admin,
                "due.scale.corrected",
                fiscalYear,
                "Barème " + label(fiscalYear) + " corrigé, " + name(category) + " : " + previous + " → " + value
                        + " MRU par mois. Motif : " + motive,
                "Exercice " + label(fiscalYear) + " · motif : " + motive,
                ActivityChange.collect()
                        .value(name(category), ActivityChange.money(previous), ActivityChange.money(value))
                        .list());
        return state(fiscalYear, scale);
    }

    private DueScale save(DueScale scale) {
        try {
            return scales.saveAndFlush(scale);
        } catch (DataIntegrityViolationException e) {
            // Deux premières saisies en même temps : la seconde relit le barème.
            throw MemberErrors.stale();
        }
    }

    private static void requireVersion(DueScale scale, Integer version) {
        if (scale == null ? version != null : version == null || version != scale.getVersion()) {
            throw MemberErrors.stale();
        }
    }

    private static void requireCategory(MemberCategory category) {
        if (category == null) {
            throw MemberErrors.field("category", "Choisissez une catégorie");
        }
    }

    private long requireAmountSet(DueScale scale, int fiscalYear, MemberCategory category) {
        var current = scale == null ? null : amounts(fiscalYear).get(category);
        if (current == null) {
            throw MemberErrors.conflict(
                    "AMOUNT_NOT_SET", "Cette catégorie n'a pas encore de montant : fixez-le dans le barème.");
        }
        return current;
    }

    private static Map<MemberCategory, Long> validate(
            Map<MemberCategory, BigDecimal> input, Map<MemberCategory, Long> current) {
        var wanted = new EnumMap<MemberCategory, Long>(MemberCategory.class);
        for (var category : MemberCategory.values()) {
            var field = "amounts." + category;
            var value = input.get(category);
            if (value != null) {
                wanted.put(category, amount(field, value));
            } else if (current.get(category) != null) {
                throw MemberErrors.field(field, "Un montant déjà fixé ne peut pas être vidé");
            }
        }
        if (wanted.isEmpty()) {
            throw MemberErrors.field("amounts", "Fixez le montant d'au moins une catégorie");
        }
        return wanted;
    }

    private static long amount(String field, BigDecimal amount) {
        if (amount == null
                || amount.signum() <= 0
                || amount.stripTrailingZeros().scale() > 0
                || amount.compareTo(BigDecimal.valueOf(Integer.MAX_VALUE)) > 0) {
            throw MemberErrors.field(field, MemberErrors.AMOUNT);
        }
        return amount.longValueExact();
    }

    private Map<MemberCategory, Long> amounts(int fiscalYear) {
        var amounts = new EnumMap<MemberCategory, Long>(MemberCategory.class);
        scaleAmounts.findByFiscalYear(fiscalYear).forEach(a -> amounts.put(a.getCategory(), a.getAmount()));
        return amounts;
    }

    private ScaleState state(int fiscalYear, DueScale scale) {
        var known = amounts(fiscalYear);
        var amounts = new EnumMap<MemberCategory, Long>(MemberCategory.class);
        for (var category : MemberCategory.values()) {
            amounts.put(category, known.get(category));
        }
        return new ScaleState(
                fiscalYear,
                scale == null ? DueCalculator.DEFAULT_GRACE_DAYS : scale.getGraceDays(),
                amounts,
                scale == null ? null : scale.getVersion());
    }

    private static long legacyAmount(Map<MemberCategory, Long> amounts) {
        return LEGACY_ORDER.stream()
                .map(amounts::get)
                .filter(java.util.Objects::nonNull)
                .findFirst()
                .orElseThrow();
    }

    private static String describe(Map<MemberCategory, Long> amounts) {
        var parts = new java.util.ArrayList<String>();
        amounts.forEach((category, amount) -> parts.add(name(category) + " " + amount + " MRU"));
        return String.join(", ", parts) + " par mois";
    }

    private static String name(MemberCategory category) {
        return DueService.label(category);
    }

    private static String label(int fiscalYear) {
        return new FiscalYear(fiscalYear).label();
    }

    private void log(
            UUID admin, String action, int fiscalYear, String text, String detail, List<ActivityChange> changes) {
        events.publishEvent(
                new ActivityPerformed(admin, action, DueService.TYPE, String.valueOf(fiscalYear), text, clock.instant())
                        .withDetail(detail)
                        .withChanges(changes));
    }

    private static List<ActivityChange> scaleChanges(
            Map<MemberCategory, Long> before, Map<MemberCategory, Long> after, Integer graceBefore, int graceAfter) {
        var changes = ActivityChange.collect();
        after.forEach((category, amount) -> changes.value(
                name(category), ActivityChange.money(before.get(category)), ActivityChange.money(amount)));
        return changes.value("délai de paiement", graceBefore == null ? null : days(graceBefore), days(graceAfter))
                .list();
    }

    private static String days(int count) {
        return count + (count > 1 ? " jours" : " jour");
    }
}
