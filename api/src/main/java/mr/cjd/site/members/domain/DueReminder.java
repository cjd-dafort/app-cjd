package mr.cjd.site.members.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.common.Language;
import org.hibernate.annotations.UuidGenerator;

/** Relance d'un membre (SPEC 014.3) : WhatsApp a été ouvert sur un message ; le texte n'est pas conservé. */
@Entity
@Table(name = "due_reminder")
public class DueReminder {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "member_id", nullable = false, updatable = false)
    private UUID memberId;

    @Column(name = "fiscal_year", nullable = false, updatable = false)
    private int fiscalYear;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false)
    private Language language;

    @Column(name = "reminded_at", nullable = false, updatable = false)
    private Instant remindedAt;

    protected DueReminder() {}

    DueReminder(UUID memberId, int fiscalYear, Language language, Instant now) {
        this.memberId = memberId;
        this.fiscalYear = fiscalYear;
        this.language = language;
        this.remindedAt = now;
    }

    public int getFiscalYear() {
        return fiscalYear;
    }

    public Language getLanguage() {
        return language;
    }

    public Instant getRemindedAt() {
        return remindedAt;
    }
}
