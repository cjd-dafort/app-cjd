package mr.cjd.site.members.web.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.members.domain.DueReminder;
import mr.cjd.site.members.domain.DueService;
import mr.cjd.site.members.domain.Member;
import mr.cjd.site.members.domain.MemberCategory;
import mr.cjd.site.members.domain.MemberStatus;

/** Fiche d'un membre avec ses paiements par exercice (US5). */
public record MemberDetail(
        UUID id,
        String memberNumber,
        String name,
        String phone,
        String email,
        LocalDate joinedOn,
        MemberStatus status,
        LocalDate leftAt,
        String notes,
        MemberCategory category,
        Language preferredLanguage,
        Exemption exemption,
        boolean anonymized,
        int version,
        List<YearHistory> history,
        List<Reminder> reminders) {

    /** Relance WhatsApp (SPEC 014.3), la plus récente d'abord. */
    public record Reminder(int fiscalYear, Language language, Instant remindedAt) {}

    /** Exemption en cours ; nulle si le membre n'est pas exempté. */
    public record Exemption(LocalDate since, String reason) {}

    /** {@code receiptNumber} nul pour un paiement antérieur à la SPEC 022, ou repris et encore sans date. */
    public record Payment(
            UUID id,
            long amount,
            LocalDate paidOn,
            UUID cashTransactionId,
            boolean cancelled,
            List<DueService.Part> months,
            String receiptNumber,
            String note,
            long unallocated,
            /** Date provisoire d'un versement repris, à confirmer (SPEC 038). */
            boolean datePending) {}

    public record YearHistory(int fiscalYear, String label, List<Payment> payments) {}

    public static MemberDetail of(Member m, List<DueService.PaymentView> payments, List<DueReminder> reminders) {
        var byYear = new java.util.TreeMap<Integer, List<Payment>>(java.util.Comparator.reverseOrder());
        for (var p : payments) {
            byYear.computeIfAbsent(p.fiscalYear(), y -> new java.util.ArrayList<>())
                    .add(new Payment(
                            p.id(),
                            p.amount(),
                            p.paidOn(),
                            p.cashTransactionId(),
                            p.cancelled(),
                            p.months(),
                            p.receiptNumber(),
                            p.note(),
                            p.unallocated(),
                            p.datePending()));
        }
        var history = byYear.entrySet().stream()
                .map(e -> new YearHistory(
                        e.getKey(), new mr.cjd.site.cashbook.api.FiscalYear(e.getKey()).label(), e.getValue()))
                .toList();
        return new MemberDetail(
                m.getId(),
                MemberNumbers.format(m.getMemberNumber()),
                m.getName(),
                m.getPhone(),
                m.getEmail(),
                m.getJoinedOn(),
                m.getStatus(),
                m.getLeftAt(),
                m.getNotes(),
                m.getCategory(),
                m.getPreferredLanguage(),
                m.isExempt() ? new Exemption(m.getExemptSince(), m.getExemptReason()) : null,
                m.isAnonymized(),
                m.getVersion(),
                history,
                reminders.stream()
                        .map(r -> new Reminder(r.getFiscalYear(), r.getLanguage(), r.getRemindedAt()))
                        .toList());
    }
}
