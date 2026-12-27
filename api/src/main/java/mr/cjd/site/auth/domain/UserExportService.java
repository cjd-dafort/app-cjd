package mr.cjd.site.auth.domain;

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
import mr.cjd.site.common.listing.ListExport;
import mr.cjd.site.common.listing.ListPdf;
import mr.cjd.site.common.listing.ListWorkbook;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Exports Excel et PDF des comptes et de la matrice des rôles (SPEC 031, FR-011), inscrits au journal. */
@Service
public class UserExportService {

    private static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");
    private static final DateTimeFormatter STAMP =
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

    private final UserManagementService management;
    private final ListPdf pdf;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    UserExportService(UserManagementService management, ListPdf pdf, ApplicationEventPublisher events, Clock clock) {
        this.management = management;
        this.pdf = pdf;
        this.events = events;
        this.clock = clock;
    }

    /** {@code ids} : lignes et ordre affichés à l'écran ; {@code null} : tous les comptes. */
    @Transactional
    public Export accounts(List<UUID> ids, Format format, UUID actor) {
        var users = select(management.list(), ids, User::getId);
        var list = new ListExport(
                "Comptes du backoffice",
                count(users.size()),
                List.of(
                        text("Personne", 22),
                        text("E-mail", 30),
                        text("Rôle", 16),
                        text("Statut", 18),
                        text("Connexion", 20),
                        text("Dernière activité", 18)),
                users.stream()
                        .map(u -> List.<Object>of(
                                u.getName(),
                                u.getEmail(),
                                u.getRole().label(),
                                status(u.getStatus()),
                                method(u),
                                u.getLastActivity() == null ? "—" : STAMP.format(u.getLastActivity())))
                        .toList());
        return write(list, format, actor, "users.exported", "Comptes exportés", "comptes");
    }

    /** {@code keys} : permissions affichées ; {@code null} : toutes. */
    @Transactional
    public Export permissions(List<String> keys, Format format, UUID actor) {
        var rows = select(RolePermissionCatalog.all(), keys, RolePermissionCatalog.Permission::key);
        var list = new ListExport(
                "Rôles et permissions",
                count(rows.size()),
                List.of(text("Permission", 60), text("Administrateur", 16), text("Éditeur", 12), text("Trésorier", 12)),
                rows.stream()
                        .map(p -> List.<Object>of(p.label(), yesNo(p.admin()), yesNo(p.editor()), yesNo(p.treasurer())))
                        .toList());
        return write(list, format, actor, "roles.exported", "Rôles et permissions exportés", "roles-permissions");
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

    private Export write(ListExport list, Format format, UUID actor, String action, String label, String fileName) {
        var content = switch (format) {
            case EXCEL -> ListWorkbook.write(list);
            case PDF -> pdf.write(list);
        };
        events.publishEvent(new ActivityPerformed(actor, action, "USER", null, label, clock.instant())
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

    private static String yesNo(boolean allowed) {
        return allowed ? "Oui" : "Non";
    }

    private static String status(UserStatus status) {
        return switch (status) {
            case INVITED -> "Invitation envoyée";
            case ACTIVE -> "Actif";
            case DISABLED -> "Désactivé";
        };
    }

    private static String method(User user) {
        if (user.getStatus() == UserStatus.INVITED) {
            return "Invitation envoyée";
        }
        return user.loginMethod() == LoginMethod.PASSWORD ? "Mot de passe" : "Lien par e-mail";
    }
}
