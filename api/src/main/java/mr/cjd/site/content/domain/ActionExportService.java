package mr.cjd.site.content.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.common.listing.ListExport;
import mr.cjd.site.common.listing.ListPdf;
import mr.cjd.site.common.listing.ListWorkbook;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Export Excel et PDF de la liste des actions (SPEC 032), inscrit au journal. */
@Service
public class ActionExportService {

    private static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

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

    private final ActionService actions;
    private final ListPdf pdf;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    ActionExportService(ActionService actions, ListPdf pdf, ApplicationEventPublisher events, Clock clock) {
        this.actions = actions;
        this.pdf = pdf;
        this.events = events;
        this.clock = clock;
    }

    /** {@code ids} : lignes et ordre affichés ; un identifiant inconnu est ignoré. */
    @Transactional
    public Export export(List<UUID> ids, Format format, UUID actor) {
        var byId = actions.list().stream().collect(Collectors.toMap(Action::getId, Function.identity()));
        var rows =
                ids.stream().distinct().map(byId::get).filter(Objects::nonNull).toList();
        if (rows.isEmpty()) {
            throw new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Rien à exporter", "Aucune ligne à exporter.");
        }
        var subtitle = rows.size() + (rows.size() > 1 ? " lignes" : " ligne");
        var list = new ListExport(
                "Actions",
                subtitle,
                List.of(
                        text("Action", 36),
                        text("Année", 12),
                        text("Lieu", 20),
                        text("Date", 12),
                        text("Statut", 24),
                        text("Version arabe", 14),
                        text("À la une", 9)),
                rows.stream().map(ActionExportService::row).toList());
        var content = switch (format) {
            case EXCEL -> ListWorkbook.write(list);
            case PDF -> pdf.write(list);
        };
        events.publishEvent(
                new ActivityPerformed(actor, "actions.exported", "ACTION", "-", "Actions exportées", clock.instant())
                        .withDetail(format.label + " · " + subtitle));
        var name = "actions-" + LocalDate.ofInstant(clock.instant(), ZONE) + "." + format.extension;
        return new Export(name, content);
    }

    private static List<Object> row(Action action) {
        var working = action.workingVersion();
        var completeness = working.arCompleteness();
        boolean arabic = completeness.filled() == completeness.total()
                && working.emptyArFields().isEmpty();
        int year = action.groupYear();
        return List.of(
                orDash(working.title().fr()),
                year + "-" + (year + 1),
                orDash(working.place().fr()),
                working.date() == null ? "—" : DATE.format(working.date()),
                status(action.getStatus()),
                arabic ? "Complet" : "À compléter",
                action.isOnline() && action.contentPublished().featured() ? "Oui" : "Non");
    }

    private static String status(PublicationStatus status) {
        return switch (status) {
            case DRAFT -> "Brouillon";
            case PUBLISHED -> "Publié";
            case PUBLISHED_MODIFIED -> "Modifications non publiées";
            default -> status.name();
        };
    }

    private static ListExport.Column text(String label, double width) {
        return new ListExport.Column(label, width, ListExport.Type.TEXT);
    }

    private static String orDash(String value) {
        return value == null ? "—" : value;
    }
}
