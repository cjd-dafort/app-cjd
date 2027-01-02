package mr.cjd.site.clubimport;

import java.time.LocalDate;
import java.util.List;

/** Contenu contrôlé des classeurs, prêt à charger. */
record ClubData(long monthlyAmount, List<MemberLine> members, List<IncomeLine> incomes, List<ExpenseLine> expenses) {

    /** {@code phone} nul = à confirmer ; {@code installments} : montants annuels non nuls, du plus ancien au plus récent. */
    record MemberLine(
            int number, String name, String phone, LocalDate joinedOn, long membershipFee, List<Long> installments) {}

    record IncomeLine(LocalDate date, long amount, String label, String donor, boolean donation, boolean anonymous) {}

    record ExpenseLine(LocalDate date, long amount, String label, String payee, String category) {}

    /** Solde attendu du compte après le chargement. */
    long expectedBalance() {
        long fees = members.stream().mapToLong(MemberLine::membershipFee).sum();
        long dues = members.stream()
                .flatMap(m -> m.installments().stream())
                .mapToLong(Long::longValue)
                .sum();
        long in = incomes.stream().mapToLong(IncomeLine::amount).sum();
        long out = expenses.stream().mapToLong(ExpenseLine::amount).sum();
        return fees + dues + in - out;
    }
}
