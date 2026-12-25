package mr.cjd.site.members.domain;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.members.infra.DueReminderRepository;
import mr.cjd.site.members.infra.MemberRepository;
import mr.cjd.site.settings.api.SettingsApi;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Relance d'un membre en retard (SPEC 014.3) : rédige le message dans les deux langues et note l'ouverture de WhatsApp.
 * Rien n'est envoyé d'ici, et le texte modifié à l'écran n'arrive jamais jusqu'à l'API.
 */
@Service
public class DueReminderService {

    private final MemberRepository members;
    private final DueReminderRepository reminders;
    private final DueService dues;
    private final DueFreezer freezer;
    private final SettingsApi settings;
    private final UserNames users;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    DueReminderService(
            MemberRepository members,
            DueReminderRepository reminders,
            DueService dues,
            DueFreezer freezer,
            SettingsApi settings,
            UserNames users,
            ApplicationEventPublisher events,
            Clock clock) {
        this.members = members;
        this.reminders = reminders;
        this.dues = dues;
        this.freezer = freezer;
        this.settings = settings;
        this.users = users;
        this.events = events;
        this.clock = clock;
    }

    /**
     * Message prêt à relire. {@code language} est la langue préférée du membre ; {@code whatsappNumber} est nul sans
     * téléphone ; {@code missingPaymentNumbers} nomme les numéros absents des paramètres, que le message ne cite pas.
     */
    public record Draft(
            Language language,
            Map<Language, String> texts,
            String whatsappNumber,
            Instant lastRemindedAt,
            List<String> missingPaymentNumbers) {}

    public record Recorded(Instant remindedAt) {}

    @Transactional(readOnly = true)
    public Draft draft(UUID memberId, int fiscalYear, UUID author) {
        DueService.requireYear(fiscalYear);
        var member = members.findById(memberId).orElseThrow(() -> MemberErrors.notFound("Membre"));
        var line = requireBehind(member, fiscalYear);
        var sender = users.names(List.of(author)).get(author);
        var missing = new ArrayList<String>();
        var bankily = paymentNumber("BANKILY", missing);
        var masrvi = paymentNumber("MASRVI", missing);
        var partial = line.dueMonths().stream()
                .filter(i -> line.months().get(i).state() == MonthState.PARTIAL)
                .toList();
        var texts = new EnumMap<Language, String>(Language.class);
        for (var language : Language.values()) {
            texts.put(
                    language,
                    DueMessages.reminder(
                            language,
                            member.getName(),
                            sender,
                            club(language),
                            line.remainingDue(),
                            fiscalYear,
                            line.dueMonths(),
                            partial,
                            bankily,
                            masrvi));
        }
        return new Draft(
                member.getPreferredLanguage(),
                texts,
                MemberDirectoryService.whatsapp(member.getPhone()).orElse(null),
                history(memberId).stream()
                        .findFirst()
                        .map(DueReminder::getRemindedAt)
                        .orElse(null),
                missing);
    }

    /** Note la relance juste avant l'ouverture de WhatsApp (FR-004) ; refusée si rien n'est dû ou sans téléphone. */
    @Transactional
    public Recorded record(UUID memberId, int fiscalYear, Language language, UUID author) {
        DueService.requireYear(fiscalYear);
        if (language == null) {
            throw MemberErrors.field("language", "Choisissez la langue du message");
        }
        // Un encaissement ou une anonymisation en cours se termine d'abord.
        freezer.lockForChange(memberId);
        var member = members.findById(memberId).orElseThrow(() -> MemberErrors.notFound("Membre"));
        requireBehind(member, fiscalYear);
        if (MemberDirectoryService.whatsapp(member.getPhone()).isEmpty()) {
            throw MemberErrors.conflict("NO_PHONE", "Ce membre n'a pas de numéro de téléphone utilisable.");
        }
        var saved = reminders.saveAndFlush(new DueReminder(memberId, fiscalYear, language, clock.instant()));
        events.publishEvent(new ActivityPerformed(
                        author,
                        "due.reminder.recorded",
                        MemberService.TYPE,
                        memberId.toString(),
                        "Relance d'un membre préparée dans WhatsApp",
                        saved.getRemindedAt())
                .withDetail(MemberNumbers.orUnnamed(member.getMemberNumber()) + " · "
                        + new FiscalYear(fiscalYear).label()));
        return new Recorded(saved.getRemindedAt());
    }

    /** Relances d'un membre, la plus récente d'abord. */
    @Transactional(readOnly = true)
    public List<DueReminder> history(UUID memberId) {
        return reminders.findByMemberIdOrderByRemindedAtDesc(memberId);
    }

    private DueService.Line requireBehind(Member member, int fiscalYear) {
        // Un ancien membre sort des relances (SPEC 022, cas limite).
        if (member.getStatus() != MemberStatus.ACTIVE) {
            throw MemberErrors.conflict("NOTHING_DUE", "Ce membre est « Ancien » : il n'est plus relancé.");
        }
        var line = dues.line(member, fiscalYear);
        if (line.remainingDue() == 0) {
            throw MemberErrors.conflict("NOTHING_DUE", "Ce membre ne doit rien à ce jour : aucune relance à envoyer.");
        }
        return line;
    }

    /** Nom du club, nul s'il n'est pas renseigné : un repère n'est jamais envoyé à un membre. */
    private String club(Language language) {
        var name = DueReceiptService.club(settings, language);
        return DueReceiptService.MISSING.equals(name) ? null : name;
    }

    private String paymentNumber(String type, List<String> missing) {
        var number = settings.donationNumber(type).orElse(null);
        if (number == null) {
            missing.add(type);
        }
        return number;
    }
}
