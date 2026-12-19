package mr.cjd.site.members.domain;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.api.DueIncomes;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.Language;
import mr.cjd.site.members.infra.DuePaymentMonthRepository;
import mr.cjd.site.members.infra.DuePaymentRepository;
import mr.cjd.site.members.infra.DueReceiptRepository;
import mr.cjd.site.members.infra.DueRepository;
import mr.cjd.site.members.infra.MemberRepository;
import mr.cjd.site.settings.api.SettingsApi;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reçu d'un paiement et messages WhatsApp (US2-7, US2-8, US5) : rien n'est stocké ni envoyé. */
@Service
public class DueReceiptService {

    /** Valeur absente des paramètres (constitution, principe V). */
    static final String MISSING = "[À CONFIRMER]";

    private final DueReceiptRepository receipts;
    private final DuePaymentRepository payments;
    private final DuePaymentMonthRepository paymentMonths;
    private final DueRepository dues;
    private final MemberRepository members;
    private final DueIncomes incomes;
    private final DueService overview;
    private final SettingsApi settings;

    DueReceiptService(
            DueReceiptRepository receipts,
            DuePaymentRepository payments,
            DuePaymentMonthRepository paymentMonths,
            DueRepository dues,
            MemberRepository members,
            DueIncomes incomes,
            DueService overview,
            SettingsApi settings) {
        this.receipts = receipts;
        this.payments = payments;
        this.paymentMonths = paymentMonths;
        this.dues = dues;
        this.members = members;
        this.incomes = incomes;
        this.overview = overview;
        this.settings = settings;
    }

    /** Tout ce que le reçu imprime ; {@code logo} est un PNG ou {@code null}. */
    public record Print(
            String number,
            String club,
            byte[] logo,
            String member,
            long amount,
            LocalDate paidOn,
            String account,
            int fiscalYear,
            List<DueService.Part> months,
            boolean cancelled) {}

    /** Message prérempli ; {@code whatsappUrl} est nul sans numéro de téléphone. */
    public record Message(String text, String whatsappUrl) {}

    @Transactional(readOnly = true)
    public Print print(UUID paymentId) {
        var receipt = receipt(paymentId);
        var payment = payments.findById(paymentId).orElseThrow();
        var due = dues.findById(payment.getDueId()).orElseThrow();
        var member = members.findById(due.getMemberId()).orElseThrow();
        return new Print(
                receipt.label(),
                club(Language.FR),
                settings.logoPng().orElse(null),
                member.getName(),
                payment.getAmount(),
                payment.getPaidOn(),
                incomes.accountName(payment.getCashTransactionId()),
                due.getFiscalYear(),
                parts(paymentId),
                cancelled(payment));
    }

    /** Message qui accompagne le reçu ; langue du membre si {@code language} est nul. */
    @Transactional(readOnly = true)
    public Message receiptMessage(UUID paymentId, Language language) {
        var receipt = receipt(paymentId);
        var payment = payments.findById(paymentId).orElseThrow();
        if (cancelled(payment)) {
            throw MemberErrors.conflict("ALREADY_CANCELLED", "Ce paiement est annulé : son reçu ne s'envoie plus.");
        }
        var due = dues.findById(payment.getDueId()).orElseThrow();
        var member = members.findById(due.getMemberId()).orElseThrow();
        var chosen = language == null ? member.getPreferredLanguage() : language;
        return message(
                member,
                DueMessages.receipt(
                        chosen,
                        member.getName(),
                        club(chosen),
                        payment.getAmount(),
                        due.getFiscalYear(),
                        parts(paymentId).stream().map(DueService.Part::month).toList(),
                        receipt.label()));
    }

    /** Relance d'un membre qui doit des mois (US5) ; 409 {@code NOTHING_DUE} sinon. */
    @Transactional(readOnly = true)
    public Message reminder(UUID memberId, int fiscalYear, Language language) {
        DueService.requireYear(fiscalYear);
        var member = members.findById(memberId).orElseThrow(() -> MemberErrors.notFound("Membre"));
        var line = overview.line(member, fiscalYear);
        // Un ancien membre sort des relances (cas limite de la spec).
        if (member.getStatus() != MemberStatus.ACTIVE) {
            throw MemberErrors.conflict("NOTHING_DUE", "Ce membre est « Ancien » : il n'est plus relancé.");
        }
        if (line.remainingDue() == 0) {
            throw MemberErrors.conflict("NOTHING_DUE", "Ce membre ne doit rien à ce jour : aucune relance à envoyer.");
        }
        var chosen = language == null ? member.getPreferredLanguage() : language;
        return message(
                member,
                DueMessages.reminder(
                        chosen,
                        member.getName(),
                        club(chosen),
                        line.remainingDue(),
                        fiscalYear,
                        line.dueMonths(),
                        line.dueMonths().stream()
                                .filter(i -> line.months().get(i).state() == MonthState.PARTIAL)
                                .toList()));
    }

    private Message message(Member member, String text) {
        return new Message(
                text,
                MemberDirectoryService.whatsapp(member.getPhone())
                        .map(number -> DueMessages.whatsappUrl(number, text))
                        .orElse(null));
    }

    private DueReceipt receipt(UUID paymentId) {
        return receipts.findByPaymentId(paymentId)
                .orElseThrow(() -> new ApiError(
                        HttpStatus.NOT_FOUND,
                        "Reçu introuvable",
                        "Ce paiement n'a pas de reçu numéroté : il a été enregistré avant leur création."));
    }

    private List<DueService.Part> parts(UUID paymentId) {
        return paymentMonths.findByPaymentIdIn(List.of(paymentId)).stream()
                .sorted(Comparator.comparingInt(DuePaymentMonth::getMonth))
                .map(m -> new DueService.Part(m.getMonth(), m.getAmount()))
                .toList();
    }

    private boolean cancelled(DuePayment payment) {
        return !incomes.cancelled(List.of(payment.getCashTransactionId())).isEmpty();
    }

    private String club(Language language) {
        var name = settings.publicItem(language).settings().get("name");
        return name == null || name.value() == null || name.value().isBlank() ? MISSING : name.value();
    }
}
