package mr.cjd.site.reports.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.common.PublishableContent;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

/**
 * Synthèse publique d'un exercice (US6, FR-008) : version de travail et copie figée à la publication. La copie publiée ne
 * change que par « Publier » ; « Dépublier » l'efface et garde le brouillon.
 */
@Entity
@Table(name = "transparency_report")
public class TransparencyReport extends PublishableContent {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "fiscal_year", nullable = false, updatable = false)
    private int fiscalYear;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    private TransparencyDraft draft;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private TransparencySnapshot published;

    protected TransparencyReport() {}

    TransparencyReport(int fiscalYear, TransparencyDraft draft) {
        this.fiscalYear = fiscalYear;
        this.draft = draft;
    }

    void saveDraft(TransparencyDraft draft, UUID actor, Instant when) {
        this.draft = draft;
        traceModification(actor, when);
        if (published != null) {
            defineStatus(PublicationStatus.PUBLISHED_MODIFIED);
        }
    }

    void publish(TransparencySnapshot snapshot, UUID actor, Instant when) {
        this.published = snapshot;
        defineStatus(PublicationStatus.PUBLISHED);
        traceModification(actor, when);
        tracePublication(actor, when);
    }

    void unpublish(UUID actor, Instant when) {
        this.published = null;
        defineStatus(PublicationStatus.DRAFT);
        traceModification(actor, when);
    }

    public UUID getId() {
        return id;
    }

    public int getFiscalYear() {
        return fiscalYear;
    }

    public TransparencyDraft getDraft() {
        return draft;
    }

    public TransparencySnapshot getPublished() {
        return published;
    }
}
