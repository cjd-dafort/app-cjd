package mr.cjd.site.reports.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.content.api.PreviewTokens;
import mr.cjd.site.reports.infra.AllocationRepository;
import mr.cjd.site.reports.infra.GrantRepository;
import mr.cjd.site.reports.infra.TransparencyReportRepository;
import mr.cjd.site.team.api.TeamApi;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Synthèse publique de transparence (US6) : brouillon pré-rempli (R-06, R-07), calcul agrégé, aperçu par jeton,
 * publication figée, dépublication, état pour l'écran Rapports. Aucune donnée nominative n'entre dans le calcul.
 */
@Service
public class TransparencyService {

    static final String TYPE = "TRANSPARENCY";
    static final String PREVIEW_PREFIX = "transparency:";
    static final int MAX_GROUPS = 8;
    static final int MAX_LABEL = 80;

    // Catégories de dépense initiales (V013, V013_3) : identifiants fixes, un renommage ne casse rien (R-07).
    static final UUID OTHER = id(5);
    static final UUID COURSES = id(6);
    static final UUID TRANSPORT = id(7);
    static final UUID MEALS = id(8);
    static final UUID COMMUNICATION = id(9);
    static final UUID FEES = id(10);
    static final UUID RUNNING = id(11);

    /** Brouillon, chiffres calculés à jour, catégories ajoutées d'office, repères restants. */
    public record Editor(
            TransparencyReport report,
            Status status,
            TransparencySnapshot computed,
            List<String> unassignedCategories,
            List<String> missing,
            boolean donationsGrouped,
            AnnualReport.PendingDates pendingDates) {}

    public record Status(
            int year,
            PublicationStatus status,
            Instant publishedAt,
            List<String> languages,
            boolean figuresChanged,
            boolean onSite,
            boolean closed) {}

    /** Synthèse servie au site : copie publiée, ou brouillon calculé en aperçu. */
    public record PublicView(TransparencySnapshot snapshot, boolean preview) {}

    /** En dessous, le total des dons révèle un montant individuel : ils rejoignent « Autre » (SPEC 015.2, FR-001). */
    private static final int MIN_DONATIONS = 3;

    private record Computed(
            TransparencySnapshot snapshot,
            List<String> unassigned,
            List<String> missing,
            boolean donationsGrouped,
            AnnualReport.PendingDates pendingDates) {}

    private final TransparencyReportRepository reports;
    private final GrantRepository grants;
    private final AllocationRepository allocations;
    private final CashFigures figures;
    private final TeamApi team;
    private final PreviewTokens previews;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final String siteUrl;

    TransparencyService(
            TransparencyReportRepository reports,
            GrantRepository grants,
            AllocationRepository allocations,
            CashFigures figures,
            TeamApi team,
            PreviewTokens previews,
            ApplicationEventPublisher events,
            Clock clock,
            @Value("${cjd.site-url}") String siteUrl) {
        this.reports = reports;
        this.grants = grants;
        this.allocations = allocations;
        this.figures = figures;
        this.team = team;
        this.previews = previews;
        this.events = events;
        this.clock = clock;
        this.siteUrl = siteUrl.replaceAll("/+$", "");
    }

    private static UUID id(int n) {
        return UUID.fromString(String.format("00000000-0000-7013-8000-%012d", n));
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    // ---------------------------------------------------------------- écran d'administration

    /** État de chaque synthèse, de la plus récente à la plus ancienne (carte « Transparence sur le site »). */
    @Transactional(readOnly = true)
    public List<Status> statuses() {
        var onSite = reports.findFirstByStatusNotOrderByFiscalYearDesc(PublicationStatus.DRAFT)
                .map(TransparencyReport::getId)
                .orElse(null);
        return reports.findAllByOrderByFiscalYearDesc().stream()
                .map(r -> status(r, onSite))
                .toList();
    }

    /** Brouillon de l'exercice, créé et pré-rempli à la première lecture. */
    @Transactional
    public Editor editor(FiscalYear year) {
        var report = reports.findByFiscalYear(year.start()).orElseGet(() -> create(year));
        return editor(report);
    }

    @Transactional
    public Editor save(FiscalYear year, TransparencyDraft input, Integer version, UUID actor) {
        var report = reports.findByFiscalYear(year.start()).orElseGet(() -> create(year));
        ReportErrors.checkVersion(version, report.getVersion());
        var draft = validate(input);
        report.saveDraft(draft, actor, clock.instant());
        flush(report);
        log(
                actor,
                "transparency.saved",
                report,
                "Synthèse " + year.label() + " enregistrée",
                "Exercice " + year.label());
        return editor(report);
    }

    /** Jeton d'aperçu de la version de travail de l'exercice, et adresse de la page du site qui l'affiche. */
    public Map<String, Object> preview(FiscalYear year) {
        var issued = previews.issue(PREVIEW_PREFIX + year.start());
        var result = new LinkedHashMap<String, Object>();
        result.put("token", issued.token());
        result.put("expiresAt", issued.expiresAt());
        result.put("url", siteUrl + "/fr/transparence?preview=" + issued.token());
        return result;
    }

    @Transactional
    public Editor publish(FiscalYear year, Integer version, String figuresToken, UUID actor) {
        var report = reports.findByFiscalYear(year.start()).orElseThrow(() -> ReportErrors.notFound("Synthèse"));
        ReportErrors.checkVersion(version, report.getVersion());
        if (!closed(year)) {
            throw ReportErrors.unprocessable(
                    "YEAR_OPEN",
                    "L'exercice " + year.label() + " n'est pas clôturé : il pourra être publié après le 31 août "
                            + year.lastDay().getYear() + ".");
        }
        var data = figures.year(year, today());
        if (data.transactionCount() == 0) {
            throw ReportErrors.unprocessable(
                    "EMPTY_YEAR", "Cet exercice n'a aucune opération : il n'y a rien à publier.");
        }
        var computed = compute(year, report.getDraft());
        if (!computed.snapshot().languages().contains("fr")) {
            throw ReportErrors.unprocessable(
                    "FRENCH_INCOMPLETE",
                    "Complétez les textes français avant de publier : "
                            + String.join(
                                    ", ",
                                    textGaps(
                                            computed.snapshot().fr(),
                                            computed.snapshot().remaining()))
                            + ".");
        }
        // SPEC 015.2, FR-005 : la caisse a pu changer depuis l'affichage sans toucher à la version du brouillon.
        if (!computed.snapshot().token().equals(figuresToken)) {
            throw ReportErrors.conflict(
                    "FIGURES_CHANGED", "Les chiffres ont changé depuis l'affichage : vérifiez-les avant de publier.");
        }
        report.publish(computed.snapshot().publishedOn(today()), actor, clock.instant());
        flush(report);
        var languages = languages(computed.snapshot());
        log(
                actor,
                "transparency.published",
                report,
                "Synthèse " + year.label() + " publiée " + languages,
                "Exercice " + year.label() + " · " + languages);
        return editor(report);
    }

    @Transactional
    public Editor unpublish(FiscalYear year, Integer version, UUID actor) {
        var report = reports.findByFiscalYear(year.start()).orElseThrow(() -> ReportErrors.notFound("Synthèse"));
        ReportErrors.checkVersion(version, report.getVersion());
        if (report.getPublished() == null) {
            throw ReportErrors.conflict("NOT_PUBLISHED", "Cette synthèse n'est pas publiée.");
        }
        var languages = languages(report.getPublished());
        report.unpublish(actor, clock.instant());
        flush(report);
        log(
                actor,
                "transparency.unpublished",
                report,
                "Synthèse " + year.label() + " dépubliée",
                "Exercice " + year.label() + " · " + languages);
        return editor(report);
    }

    /** Langues en ligne, pour le journal (SPEC 015.2, FR-008). */
    private static String languages(TransparencySnapshot snapshot) {
        return snapshot.languages().contains("ar") ? "en français et en arabe" : "en français";
    }

    // ---------------------------------------------------------------- site public

    /**
     * Synthèse du site dans la langue demandée : brouillon calculé si le jeton d'aperçu est valide, sinon la plus récente
     * publiée ; vide si aucune ou si la langue n'est pas complète.
     */
    @Transactional(readOnly = true)
    public Optional<PublicView> publicView(String language, String previewToken) {
        var purpose = previewToken == null ? Optional.<String>empty() : previews.purposeOf(previewToken);
        if (purpose.isPresent() && purpose.get().startsWith(PREVIEW_PREFIX)) {
            int start;
            try {
                start = Integer.parseInt(purpose.get().substring(PREVIEW_PREFIX.length()));
            } catch (NumberFormatException e) {
                start = -1;
            }
            var report = reports.findByFiscalYear(start);
            if (report.isPresent()) {
                var snapshot = compute(new FiscalYear(start), report.get().getDraft())
                        .snapshot()
                        .publishedOn(today());
                return Optional.of(new PublicView(snapshot, true));
            }
        }
        return reports.findFirstByStatusNotOrderByFiscalYearDesc(PublicationStatus.DRAFT)
                .map(TransparencyReport::getPublished)
                .filter(s -> s.languages().contains(language))
                .map(s -> new PublicView(s, false));
    }

    /** Langues dans lesquelles le site montre une synthèse (plan du site, FR-011). */
    @Transactional(readOnly = true)
    public List<String> publishedLanguages() {
        return reports.findFirstByStatusNotOrderByFiscalYearDesc(PublicationStatus.DRAFT)
                .map(r -> r.getPublished().languages())
                .orElse(List.of());
    }

    // ---------------------------------------------------------------- calcul

    private Editor editor(TransparencyReport report) {
        var year = new FiscalYear(report.getFiscalYear());
        var computed = compute(year, report.getDraft());
        var onSite = reports.findFirstByStatusNotOrderByFiscalYearDesc(PublicationStatus.DRAFT)
                .map(TransparencyReport::getId)
                .orElse(null);
        return new Editor(
                report,
                status(report, onSite),
                computed.snapshot(),
                computed.unassigned(),
                computed.missing(),
                computed.donationsGrouped(),
                computed.pendingDates());
    }

    private Status status(TransparencyReport report, UUID onSite) {
        var published = report.getPublished();
        boolean changed = published != null
                && !published.sameFigures(compute(new FiscalYear(report.getFiscalYear()), report.getDraft())
                        .snapshot());
        return new Status(
                report.getFiscalYear(),
                report.getStatus(),
                published == null ? null : report.getPublishedAt(),
                published == null ? List.of() : published.languages(),
                changed,
                report.getId().equals(onSite),
                closed(new FiscalYear(report.getFiscalYear())));
    }

    /** Un exercice est clôturé quand son 31 août est passé (SPEC 015.2, R-02) : aucun acte de clôture. */
    private boolean closed(FiscalYear year) {
        return today().isAfter(year.lastDay());
    }

    private Computed compute(FiscalYear year, TransparencyDraft draft) {
        var data = figures.year(year, today());
        var missing = new ArrayList<String>();

        // Ressources : par catégorie de recette (intitulés FR et AR de la caisse).
        int donations = figures.donationCount(year, today());
        boolean donationsGrouped = donations > 0 && donations < MIN_DONATIONS;
        var incomeParts = parts(donationsGrouped ? withoutDonationLine(data) : incomeLines(data));

        // Dépenses : par groupe ; une catégorie hors de tout groupe rejoint le dernier groupe (R-06).
        var byCategory = new HashMap<UUID, CashFigures.CategoryAmount>();
        data.expenseByCategory().forEach(c -> byCategory.put(c.categoryId(), c));
        var grouped = new HashSet<UUID>();
        draft.expenseGroups().forEach(g -> grouped.addAll(g.categoryIds()));
        var unassigned = new ArrayList<CashFigures.Category>();
        for (var category : figures.expenseCategories()) {
            boolean used = byCategory.containsKey(category.id());
            if ((category.active() || used) && !grouped.contains(category.id())) {
                unassigned.add(category);
            }
        }
        var groups = new ArrayList<Named>();
        for (int i = 0; i < draft.expenseGroups().size(); i++) {
            var group = draft.expenseGroups().get(i);
            long amount = group.categoryIds().stream()
                    .map(byCategory::get)
                    .filter(java.util.Objects::nonNull)
                    .mapToLong(CashFigures.CategoryAmount::amount)
                    .sum();
            if (i == draft.expenseGroups().size() - 1) {
                amount += unassigned.stream()
                        .map(c -> byCategory.get(c.id()))
                        .filter(java.util.Objects::nonNull)
                        .mapToLong(CashFigures.CategoryAmount::amount)
                        .sum();
            }
            groups.add(new Named(group.labelFr(), group.labelAr(), amount));
            if (!TransparencyTexts.filled(group.labelAr())) {
                missing.add("Intitulé arabe du groupe « " + group.labelFr() + " »");
            }
        }
        var expenseParts = parts(groups);
        long direct = draft.directCategoryIds().stream()
                .map(byCategory::get)
                .filter(java.util.Objects::nonNull)
                .mapToLong(CashFigures.CategoryAmount::amount)
                .sum();
        long remaining = data.income() - data.expense();

        var next = new FiscalYear(year.start() + 1).label();
        var fr = draft.fr().withYear(year.label(), next);
        var ar = draft.ar().withYear(year.label(), next);
        textGaps(ar, remaining).forEach(gap -> missing.add("Texte arabe : " + gap));
        var languages = new ArrayList<String>();
        if (fr.complete(remaining)) {
            languages.add("fr");
        }
        boolean arabicLabels = groups.stream().allMatch(g -> TransparencyTexts.filled(g.labelAr()))
                && incomeParts.stream().allMatch(p -> TransparencyTexts.filled(p.labelAr()));
        if (ar.complete(remaining) && arabicLabels) {
            languages.add("ar");
        }

        var snapshot = new TransparencySnapshot(
                year.start(),
                year.label(),
                null,
                new TransparencySnapshot.Amounts(data.income(), incomeParts),
                new TransparencySnapshot.Amounts(data.expense(), expenseParts),
                Shares.percent(direct, data.expense()),
                remaining,
                funders(year, draft.hiddenFunders()),
                donationsGrouped ? 0 : donations,
                fr,
                ar,
                List.copyOf(languages));
        return new Computed(
                snapshot,
                unassigned.stream().map(CashFigures.Category::nameFr).toList(),
                List.copyOf(missing),
                donationsGrouped,
                new AnnualReport.PendingDates(
                        data.pendingDates().count(), data.pendingDates().amount()));
    }

    private record Named(String labelFr, String labelAr, long amount) {}

    private static List<Named> incomeLines(CashFigures.YearFigures data) {
        return data.incomeByCategory().stream()
                .map(c -> new Named(c.nameFr(), c.nameAr(), c.amount()))
                .toList();
    }

    /** Un ou deux dons : leur montant rejoint la ligne « Autre », créée si elle est vide. */
    private List<Named> withoutDonationLine(CashFigures.YearFigures data) {
        var other = figures.otherIncomeCategory();
        long amount = 0;
        var lines = new ArrayList<Named>();
        for (var c : data.incomeByCategory()) {
            if (c.categoryId().equals(CashFigures.DONATION_CATEGORY)
                    || c.categoryId().equals(CashFigures.OTHER_INCOME_CATEGORY)) {
                amount += c.amount();
            } else {
                lines.add(new Named(c.nameFr(), c.nameAr(), c.amount()));
            }
        }
        // « Autre », jamais utilisée, a pu être supprimée : ses intitulés d'origine la remplacent.
        lines.add(new Named(
                other.map(CashFigures.Category::nameFr).orElse("Autre"),
                other.map(CashFigures.Category::nameAr).orElse("أخرى"),
                amount));
        return lines;
    }

    /** Parts non nulles, de la plus forte à la plus faible, en pour cent (somme = 100, plus fort reste). */
    private static List<TransparencySnapshot.Part> parts(List<Named> lines) {
        var kept = lines.stream()
                .filter(l -> l.amount() > 0)
                .sorted((a, b) -> Long.compare(b.amount(), a.amount()))
                .toList();
        var percents = Shares.of(kept.stream().map(Named::amount).toList());
        var result = new ArrayList<TransparencySnapshot.Part>(kept.size());
        for (int i = 0; i < kept.size(); i++) {
            var l = kept.get(i);
            result.add(new TransparencySnapshot.Part(
                    l.labelFr(), l.labelAr() == null ? "" : l.labelAr(), l.amount(), percents.get(i)));
        }
        return result;
    }

    /** Textes manquants d'une langue, pour le résultat donné. */
    private static List<String> textGaps(TransparencyTexts texts, long remaining) {
        var gaps = new ArrayList<String>();
        if (!TransparencyTexts.filled(texts.intro())) {
            gaps.add("introduction");
        }
        if (!TransparencyTexts.filled(texts.directShare())) {
            gaps.add("part aux élèves");
        }
        if (!TransparencyTexts.filled(remaining > 0 ? texts.remaining() : texts.remainingNone())) {
            gaps.add("montant restant");
        }
        return gaps;
    }

    /**
     * Bailleurs cités (R-09) : subventions ayant reçu une recette validée, non annulée, datée dans l'exercice ; moins
     * ceux retirés par l'administrateur ; un nom par bailleur ; logo du partenaire visible lié, s'il existe.
     */
    private List<TransparencySnapshot.Funder> funders(FiscalYear year, List<String> hidden) {
        var all = grants.findAll();
        if (all.isEmpty()) {
            return List.of();
        }
        var byGrant = new HashMap<UUID, List<UUID>>();
        for (var allocation :
                allocations.findByGrantIdIn(all.stream().map(Grant::getId).toList())) {
            byGrant.computeIfAbsent(allocation.getGrantId(), k -> new ArrayList<>())
                    .add(allocation.getTransactionId());
        }
        var funded = new HashSet<UUID>();
        var lines = figures.transactions(
                byGrant.values().stream().flatMap(List::stream).toList());
        var lineById = new HashMap<UUID, CashFigures.TransactionLine>();
        lines.forEach(l -> lineById.put(l.id(), l));
        byGrant.forEach((grant, txs) -> {
            for (var tx : txs) {
                var line = lineById.get(tx);
                if (line != null
                        && line.counted()
                        && "INCOME".equals(line.type())
                        && !line.date().isBefore(year.firstDay())
                        && !line.date().isAfter(year.lastDay())) {
                    funded.add(grant);
                    return;
                }
            }
        });
        var logos = new HashMap<UUID, String>();
        team.visiblePartners()
                .forEach(p ->
                        logos.put(p.id(), p.logo() == null ? null : p.logo().src()));
        var hiddenNames = new HashSet<String>();
        hidden.forEach(h -> hiddenNames.add(h.strip().toLowerCase(java.util.Locale.ROOT)));
        var result = new LinkedHashMap<String, TransparencySnapshot.Funder>();
        all.stream()
                .filter(g -> funded.contains(g.getId()))
                .sorted(java.util.Comparator.comparing(Grant::getFunder, String.CASE_INSENSITIVE_ORDER))
                .forEach(g -> {
                    var key = g.getFunder().strip().toLowerCase(java.util.Locale.ROOT);
                    if (hiddenNames.contains(key)) {
                        return;
                    }
                    var logo = g.getPartnerId() == null ? null : logos.get(g.getPartnerId());
                    var existing = result.get(key);
                    if (existing == null || (existing.logoUrl() == null && logo != null)) {
                        result.put(
                                key,
                                new TransparencySnapshot.Funder(g.getFunder().strip(), logo));
                    }
                });
        return List.copyOf(result.values());
    }

    /** Bailleurs qui seraient cités, y compris ceux retirés : l'éditeur les propose au retrait ou au rétablissement. */
    @Transactional(readOnly = true)
    public List<String> candidateFunders(FiscalYear year) {
        return funders(year, List.of()).stream()
                .map(TransparencySnapshot.Funder::name)
                .toList();
    }

    // ---------------------------------------------------------------- brouillon

    private TransparencyReport create(FiscalYear year) {
        var previous = reports.findFirstByFiscalYearLessThanOrderByFiscalYearDesc(year.start());
        var draft = previous.map(p -> {
                    var d = p.getDraft();
                    return new TransparencyDraft(d.expenseGroups(), d.directCategoryIds(), List.of(), d.fr(), d.ar());
                })
                .orElseGet(TransparencyService::defaultDraft);
        try {
            return reports.saveAndFlush(new TransparencyReport(year.start(), draft));
        } catch (DataIntegrityViolationException e) {
            // Deux premières lectures simultanées : l'autre a créé la ligne.
            return reports.findByFiscalYear(year.start()).orElseThrow(() -> e);
        }
    }

    /** Pré-remplissage d'après la maquette (R-07) : intitulés et textes FR ; rien d'inventé en arabe. */
    static TransparencyDraft defaultDraft() {
        return new TransparencyDraft(
                List.of(
                        new ExpenseGroup("Cours et fournitures", "", List.of(COURSES)),
                        new ExpenseGroup("Transport des enseignants et des élèves", "", List.of(TRANSPORT)),
                        new ExpenseGroup("Repas pendant les sessions", "", List.of(MEALS)),
                        new ExpenseGroup(
                                "Fonctionnement, communication et frais",
                                "",
                                List.of(RUNNING, COMMUNICATION, FEES, OTHER))),
                List.of(COURSES, TRANSPORT, MEALS),
                List.of(),
                new TransparencyTexts(
                        "Chaque année, le bureau publie ses comptes. Voici le bilan de l’exercice {exercice},"
                                + " présenté à l’assemblée générale.",
                        "des dépenses sont allées directement aux élèves : cours, fournitures, transport et repas.",
                        "restent disponibles : ils financent la rentrée {suivant} et les cours du bac.",
                        "Les dépenses de l’exercice ont atteint ou dépassé les ressources : aucun montant ne reste"
                                + " disponible."),
                TransparencyTexts.empty());
    }

    private TransparencyDraft validate(TransparencyDraft input) {
        if (input == null
                || input.expenseGroups() == null
                || input.expenseGroups().isEmpty()) {
            throw ReportErrors.field("expenseGroups", "Ajoutez au moins un groupe de dépenses");
        }
        if (input.expenseGroups().size() > MAX_GROUPS) {
            throw ReportErrors.field("expenseGroups", "Huit groupes au plus");
        }
        var known = new HashSet<UUID>();
        figures.expenseCategories().forEach(c -> known.add(c.id()));
        var seen = new HashSet<UUID>();
        var groups = new ArrayList<ExpenseGroup>();
        for (int i = 0; i < input.expenseGroups().size(); i++) {
            var g = input.expenseGroups().get(i);
            var field = "expenseGroups[" + i + "]";
            var labelFr = g.labelFr() == null ? "" : g.labelFr().strip();
            var labelAr = g.labelAr() == null ? "" : g.labelAr().strip();
            if (labelFr.isEmpty()) {
                throw ReportErrors.field(field + ".labelFr", "Indiquez l'intitulé du groupe");
            }
            if (labelFr.length() > MAX_LABEL || labelAr.length() > MAX_LABEL) {
                throw ReportErrors.field(field + ".labelFr", "80 caractères au plus");
            }
            var ids = new LinkedHashSet<UUID>(g.categoryIds() == null ? List.of() : g.categoryIds());
            for (var id : ids) {
                if (!known.contains(id)) {
                    throw ReportErrors.field(field + ".categoryIds", "Catégorie de dépense inconnue");
                }
                if (!seen.add(id)) {
                    throw ReportErrors.field(
                            field + ".categoryIds", "Une catégorie ne peut appartenir qu'à un seul groupe");
                }
            }
            groups.add(new ExpenseGroup(labelFr, labelAr, List.copyOf(ids)));
        }
        var direct = new LinkedHashSet<UUID>(input.directCategoryIds() == null ? List.of() : input.directCategoryIds());
        for (var id : direct) {
            if (!known.contains(id)) {
                throw ReportErrors.field("directCategoryIds", "Catégorie de dépense inconnue");
            }
        }
        var hidden = input.hiddenFunders() == null
                ? List.<String>of()
                : input.hiddenFunders().stream()
                        .filter(TransparencyTexts::filled)
                        .map(String::strip)
                        .distinct()
                        .toList();
        return new TransparencyDraft(
                List.copyOf(groups), List.copyOf(direct), hidden, texts(input.fr(), "fr"), texts(input.ar(), "ar"));
    }

    private static TransparencyTexts texts(TransparencyTexts t, String lang) {
        if (t == null) {
            return TransparencyTexts.empty();
        }
        var result = new TransparencyTexts(
                clean(t.intro()), clean(t.directShare()), clean(t.remaining()), clean(t.remainingNone()));
        for (var entry : Map.of(
                        "intro", result.intro(),
                        "directShare", result.directShare(),
                        "remaining", result.remaining(),
                        "remainingNone", result.remainingNone())
                .entrySet()) {
            if (entry.getValue().length() > TransparencyTexts.MAX) {
                throw ReportErrors.field("texts." + lang + "." + entry.getKey(), "400 caractères au plus");
            }
        }
        return result;
    }

    private static String clean(String text) {
        return text == null ? "" : text.strip();
    }

    private void flush(TransparencyReport report) {
        try {
            reports.saveAndFlush(report);
        } catch (ObjectOptimisticLockingFailureException e) {
            throw ReportErrors.stale();
        }
    }

    private void log(UUID actor, String action, TransparencyReport report, String label, String detail) {
        events.publishEvent(new ActivityPerformed(
                        actor, action, TYPE, String.valueOf(report.getFiscalYear()), label, clock.instant())
                .withDetail(detail));
    }
}
