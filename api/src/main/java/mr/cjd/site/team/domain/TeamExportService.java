package mr.cjd.site.team.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.listing.ListExport;
import mr.cjd.site.common.listing.ListPdf;
import mr.cjd.site.common.listing.ListWorkbook;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Exports Excel et PDF des listes du bureau, des partenaires et des publics (SPEC 033), inscrits au journal. La fiche
 * du registre liée n'y figure jamais.
 */
@Service
public class TeamExportService {

    private static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");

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

    private final TeamService team;
    private final ListPdf pdf;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    TeamExportService(TeamService team, ListPdf pdf, ApplicationEventPublisher events, Clock clock) {
        this.team = team;
        this.pdf = pdf;
        this.events = events;
        this.clock = clock;
    }

    /** {@code ids} : lignes et ordre affichés (actifs ou anciens) ; {@code null} : tout le bureau actuel. */
    @Transactional
    public Export members(List<UUID> ids, Format format, UUID actor) {
        var all = new java.util.ArrayList<>(team.members(BoardMember.Status.ACTIVE));
        if (ids != null) {
            all.addAll(team.members(BoardMember.Status.FORMER));
        }
        var rows = select(all, ids, BoardMember::getId);
        var list = new ListExport(
                "Bureau",
                count(rows.size()),
                List.of(
                        text("Ordre", 8),
                        text("Membre", 28),
                        text("Fonction", 28),
                        text("Fonction en arabe", 28),
                        text("Statut", 10),
                        text("Années au bureau", 16)),
                rows.stream()
                        .map(m -> List.<Object>of(
                                rank(
                                        all.stream()
                                                .filter(o -> o.getStatus() == m.getStatus())
                                                .toList(),
                                        m),
                                m.getName(),
                                orDash(m.getRoleFr()),
                                orDash(m.getRoleAr()),
                                m.getStatus() == BoardMember.Status.FORMER ? "Ancien" : "Actif",
                                orDash(m.getTermYears())))
                        .toList());
        return write(list, format, actor, "board.exported", "Bureau exporté", TeamService.MEMBER_TYPE, "bureau");
    }

    @Transactional
    public Export partners(List<UUID> ids, Format format, UUID actor) {
        var all = team.partners();
        var rows = select(all, ids, Partner::getId);
        var list = new ListExport(
                "Partenaires",
                count(rows.size()),
                List.of(text("Ordre", 8), text("Partenaire", 30), text("Site web", 45), text("Sur le site", 12)),
                rows.stream()
                        .map(p -> List.<Object>of(
                                rank(all, p),
                                p.getName(),
                                p.getLink() == null ? "Pas de lien" : p.getLink(),
                                p.isVisible() ? "Visible" : "Masqué"))
                        .toList());
        return write(
                list,
                format,
                actor,
                "partners.exported",
                "Partenaires exportés",
                TeamService.PARTNER_TYPE,
                "partenaires");
    }

    @Transactional
    public Export audiences(List<String> keys, Format format, UUID actor) {
        var all = team.audiences();
        var rows = select(all, keys, Audience::getKey);
        var list = new ListExport(
                "Textes « Devenir partenaire »",
                count(rows.size()),
                List.of(
                        text("Ordre", 8),
                        text("Public", 24),
                        text("Texte en français", 40),
                        text("Texte en arabe", 40)),
                rows.stream()
                        .map(a -> List.<Object>of(
                                rank(all, a), label(a.getKey()), orDash(a.getTextFr()), orDash(a.getTextAr())))
                        .toList());
        return write(
                list,
                format,
                actor,
                "audiences.exported",
                "Textes « Devenir partenaire » exportés",
                TeamService.AUDIENCE_TYPE,
                "publics");
    }

    /** Place sur le site, telle que la colonne « Ordre » du tableau la montre. */
    private static <T> String rank(List<T> all, T row) {
        return String.valueOf(all.indexOf(row) + 1);
    }

    private static String label(String key) {
        return switch (key) {
            case "PUBLIC" -> "Grand public et diaspora";
            case "NGO" -> "ONG et bailleurs de fonds";
            case "COMPANY" -> "Entreprises privées";
            case "INSTITUTION" -> "Institutions publiques";
            default -> key;
        };
    }

    private static <T, K> List<T> select(List<T> all, List<K> keys, Function<T, K> key) {
        var rows = all;
        if (keys != null) {
            if (keys.size() > ListExport.MAX_ROWS || keys.stream().anyMatch(Objects::isNull)) {
                throw new ApiError(HttpStatus.BAD_REQUEST, "Sélection invalide", "La sélection est trop longue.");
            }
            var byKey = all.stream().collect(Collectors.toMap(key, Function.identity()));
            rows = keys.stream()
                    .distinct()
                    .map(byKey::get)
                    .filter(Objects::nonNull)
                    .toList();
        }
        if (rows.isEmpty()) {
            throw new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Rien à exporter", "Aucune ligne à exporter.");
        }
        return rows;
    }

    private Export write(
            ListExport list, Format format, UUID actor, String action, String label, String type, String fileName) {
        var content = switch (format) {
            case EXCEL -> ListWorkbook.write(list);
            case PDF -> pdf.write(list);
        };
        events.publishEvent(new ActivityPerformed(actor, action, type, "-", label, clock.instant())
                .withDetail(format.label + " · " + list.subtitle()));
        var name = fileName + "-" + LocalDate.ofInstant(clock.instant(), ZONE) + "." + format.extension;
        return new Export(name, content);
    }

    private static ListExport.Column text(String label, double width) {
        return new ListExport.Column(label, width, ListExport.Type.TEXT);
    }

    private static String count(int rows) {
        return rows + (rows > 1 ? " lignes" : " ligne");
    }

    private static String orDash(String value) {
        return value == null ? "—" : value;
    }
}
