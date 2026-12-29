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

/** Export Excel et PDF de la liste des actualités (SPEC 032), inscrit au journal. */
@Service
public class NewsExportService {

    private static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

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

    private final NewsService news;
    private final ListPdf pdf;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    NewsExportService(NewsService news, ListPdf pdf, ApplicationEventPublisher events, Clock clock) {
        this.news = news;
        this.pdf = pdf;
        this.events = events;
        this.clock = clock;
    }

    /** {@code ids} : lignes et ordre affichés ; un identifiant inconnu est ignoré. */
    @Transactional
    public Export export(List<UUID> ids, Format format, UUID actor) {
        var byId = news.list().stream().collect(Collectors.toMap(NewsItem::getId, Function.identity()));
        var rows =
                ids.stream().distinct().map(byId::get).filter(Objects::nonNull).toList();
        if (rows.isEmpty()) {
            throw new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Rien à exporter", "Aucune ligne à exporter.");
        }
        var subtitle = rows.size() + (rows.size() > 1 ? " lignes" : " ligne");
        var list = new ListExport(
                "Actualités",
                subtitle,
                List.of(text("Titre", 48), text("Statut", 24), text("Version arabe", 14), text("Date", 18)),
                rows.stream().map(NewsExportService::row).toList());
        var content = switch (format) {
            case EXCEL -> ListWorkbook.write(list);
            case PDF -> pdf.write(list);
        };
        events.publishEvent(
                new ActivityPerformed(actor, "news.exported", "NEWS", "-", "Actualités exportées", clock.instant())
                        .withDetail(format.label + " · " + subtitle));
        var name = "actualites-" + LocalDate.ofInstant(clock.instant(), ZONE) + "." + format.extension;
        return new Export(name, content);
    }

    private static List<Object> row(NewsItem item) {
        var working = item.workingVersion();
        boolean arabic = working.emptyArFields().isEmpty() && working.title().ar() != null;
        var scheduled = item.getScheduledFor();
        String date;
        if (item.getStatus() == PublicationStatus.SCHEDULED && scheduled != null) {
            date = DATE_TIME.format(scheduled.atZone(ZONE));
        } else {
            date = working.displayDate() == null ? "—" : DATE.format(working.displayDate());
        }
        return List.of(
                orDash(working.title().fr()), status(item.getStatus()), arabic ? "Complet" : "À compléter", date);
    }

    private static String status(PublicationStatus status) {
        return switch (status) {
            case DRAFT -> "Brouillon";
            case SCHEDULED -> "Programmé";
            case PUBLISHED -> "Publié";
            case PUBLISHED_MODIFIED -> "Modifications non publiées";
        };
    }

    private static ListExport.Column text(String label, double width) {
        return new ListExport.Column(label, width, ListExport.Type.TEXT);
    }

    private static String orDash(String value) {
        return value == null ? "—" : value;
    }
}
