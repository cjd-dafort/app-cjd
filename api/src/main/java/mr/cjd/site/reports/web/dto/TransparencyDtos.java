package mr.cjd.site.reports.web.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.reports.domain.AnnualReport;
import mr.cjd.site.reports.domain.ExpenseGroup;
import mr.cjd.site.reports.domain.TransparencyDraft;
import mr.cjd.site.reports.domain.TransparencyService;
import mr.cjd.site.reports.domain.TransparencySnapshot;
import mr.cjd.site.reports.domain.TransparencyTexts;

/** DTO de la synthèse de transparence (contrat : schémas Transparency*, PublicTransparency). */
public final class TransparencyDtos {

    private TransparencyDtos() {}

    public record Texts(TransparencyTexts fr, TransparencyTexts ar) {}

    public record DraftInput(
            Integer version,
            List<ExpenseGroup> expenseGroups,
            List<UUID> directCategoryIds,
            List<String> hiddenFunders,
            Texts texts) {

        public TransparencyDraft toDraft() {
            return new TransparencyDraft(
                    expenseGroups,
                    directCategoryIds,
                    hiddenFunders,
                    texts == null ? null : texts.fr(),
                    texts == null ? null : texts.ar());
        }

        static DraftInput of(TransparencyDraft d, int version) {
            return new DraftInput(
                    version, d.expenseGroups(), d.directCategoryIds(), d.hiddenFunders(), new Texts(d.fr(), d.ar()));
        }
    }

    public record Category(UUID id, String nameFr, boolean active) {}

    public record Editor(
            TransparencyService.Status status,
            DraftInput draft,
            TransparencySnapshot computed,
            String figuresToken,
            List<String> unassignedCategories,
            List<String> missing,
            boolean nameWarning,
            boolean donationsGrouped,
            AnnualReport.PendingDates pendingDates,
            List<Category> categories,
            List<String> candidateFunders) {

        public static Editor of(
                TransparencyService.Editor e, List<Category> categories, List<String> candidateFunders) {
            return new Editor(
                    e.status(),
                    DraftInput.of(e.report().getDraft(), e.report().getVersion()),
                    e.computed(),
                    e.computed().token(),
                    e.unassignedCategories(),
                    e.missing(),
                    true,
                    e.donationsGrouped(),
                    e.pendingDates(),
                    categories,
                    candidateFunders);
        }
    }

    public record Line(String label, long amount, int percent) {}

    public record Amounts(long total, List<Line> parts) {}

    public record Funder(String name, String logoUrl) {}

    /** Synthèse dans une langue : aucun identifiant interne, nom de personne, justificatif ni montant d'opération. */
    public record PublicTransparency(
            int year,
            String label,
            LocalDate publishedOn,
            boolean preview,
            Amounts income,
            Amounts expenses,
            int directShare,
            long remaining,
            List<Funder> funders,
            int donationCount,
            TransparencyTexts texts,
            List<String> languages) {

        public static PublicTransparency of(TransparencySnapshot s, String lang, boolean preview) {
            boolean ar = "ar".equals(lang);
            return new PublicTransparency(
                    s.fiscalYear(),
                    s.label(),
                    s.publishedOn() == null ? null : LocalDate.parse(s.publishedOn()),
                    preview,
                    amounts(s.income(), ar),
                    amounts(s.expenses(), ar),
                    s.directShare(),
                    s.remaining(),
                    s.funders().stream()
                            .map(f -> new Funder(f.name(), f.logoUrl()))
                            .toList(),
                    s.donationCount(),
                    ar ? s.ar() : s.fr(),
                    s.languages());
        }

        private static Amounts amounts(TransparencySnapshot.Amounts a, boolean ar) {
            return new Amounts(
                    a.total(),
                    a.parts().stream()
                            .map(p -> new Line(
                                    ar && p.labelAr() != null && !p.labelAr().isBlank() ? p.labelAr() : p.labelFr(),
                                    p.amount(),
                                    p.percent()))
                            .toList());
        }
    }
}
