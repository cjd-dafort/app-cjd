package mr.cjd.site.messages.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.listing.ListExport;
import mr.cjd.site.common.listing.ListPdf;
import mr.cjd.site.common.listing.ListWorkbook;
import mr.cjd.site.messages.infra.MessageQueries;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Exports Excel et PDF de la liste (SPEC 034, US4), inscrits au journal. La note interne n'y figure jamais. */
@Service
public class MessageExportService {

    private static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");
    private static final DateTimeFormatter RECEIVED =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").withZone(ZONE);

    public enum Format {
        EXCEL("Excel", "xlsx"),
        PDF("PDF", "pdf");

        private final String label;
        private final String extension;

        Format(String label, String extension) {
            this.label = label;
            this.extension = extension;
        }
    }

    public record Export(String fileName, byte[] content) {}

    private final MessageQueries queries;
    private final ListPdf pdf;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    MessageExportService(MessageQueries queries, ListPdf pdf, ApplicationEventPublisher events, Clock clock) {
        this.queries = queries;
        this.pdf = pdf;
        this.events = events;
        this.clock = clock;
    }

    /** {@code ids} : les lignes choisies à l'écran, dans son ordre. */
    @Transactional
    public Export export(List<UUID> ids, Format format, UUID actor) {
        if (ids == null || ids.size() > ListExport.MAX_ROWS || ids.stream().anyMatch(java.util.Objects::isNull)) {
            throw new ApiError(HttpStatus.BAD_REQUEST, "Sélection invalide", "La sélection n'est pas valide.");
        }
        var rows = queries.byIds(ids);
        if (rows.isEmpty()) {
            throw new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Rien à exporter", "Aucune ligne à exporter.");
        }
        var count = rows.size() + (rows.size() > 1 ? " lignes" : " ligne");
        var list = new ListExport(
                "Messages",
                count,
                List.of(
                        text("De", 18),
                        text("Profil", 16),
                        text("Contact", 22),
                        text("Langue", 9),
                        text("Message", 60),
                        text("Reçu", 16),
                        text("Statut", 10)),
                rows.stream()
                        .map(row -> List.<Object>of(
                                row.name(),
                                row.profile().label(),
                                row.contact(),
                                row.language() == Language.AR ? "Arabe" : "Français",
                                row.text(),
                                RECEIVED.format(row.receivedAt()),
                                status(row.status())))
                        .toList());
        var content = switch (format) {
            case EXCEL -> ListWorkbook.write(list);
            case PDF -> pdf.write(list);
        };
        events.publishEvent(new ActivityPerformed(
                        actor, "messages.exported", MessageService.TYPE, null, "Messages exportés", clock.instant())
                .withDetail(format.label + " · " + count));
        var name = "messages-" + LocalDate.ofInstant(clock.instant(), ZONE) + "." + format.extension;
        return new Export(name, content);
    }

    private static String status(MessageStatus status) {
        return switch (status) {
            case NEW -> "Non lu";
            case READ -> "À traiter";
            case HANDLED -> "Traité";
        };
    }

    private static ListExport.Column text(String label, double width) {
        return new ListExport.Column(label, width, ListExport.Type.TEXT);
    }
}
