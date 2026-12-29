package mr.cjd.site.members.domain;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Clock;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.MemberNumbers;
import org.dhatim.fastexcel.Workbook;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Export du registre en classeur (SPEC 014.1, FR-001) : sans notes ni motif d'exemption. Les valeurs sont écrites comme
 * texte, jamais comme formule. Inscrit au journal sans nom ni coordonnées.
 */
@Service
public class MemberRegistryExport {

    private static final List<String> HEADER = List.of(
            "Numéro",
            "Nom",
            "Téléphone",
            "E-mail",
            "Catégorie",
            "Statut",
            "Adhésion",
            "Langue",
            "Cotisation de l'exercice");

    private final MemberService members;
    private final DueService dues;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    MemberRegistryExport(MemberService members, DueService dues, ApplicationEventPublisher events, Clock clock) {
        this.members = members;
        this.dues = dues;
        this.events = events;
        this.clock = clock;
    }

    @Transactional
    public byte[] export(MemberStatus status, MemberCategory category, UUID author) {
        return workbook(members.search(null, status, category), status, category, author);
    }

    /** Export des lignes affichées à l'écran, dans leur ordre : la sélection, sinon le résultat filtré (SPEC 011.2). */
    @Transactional
    public byte[] export(List<UUID> ids, UUID author) {
        var byId = members.search(null, null, null).stream().collect(Collectors.toMap(Member::getId, m -> m));
        var rows = ids.stream().map(byId::get).filter(Objects::nonNull).toList();
        return workbook(rows, null, null, author);
    }

    private byte[] workbook(List<Member> rows, MemberStatus status, MemberCategory category, UUID author) {
        var statuses = dues.currentStatuses();
        var out = new ByteArrayOutputStream();
        try (var workbook = new Workbook(out, "CJD", "1.0")) {
            var sheet = workbook.newWorksheet("Registre");
            for (int column = 0; column < HEADER.size(); column++) {
                sheet.value(0, column, HEADER.get(column));
                sheet.style(0, column).bold().set();
                sheet.width(column, 20);
            }
            int row = 1;
            for (var member : rows) {
                var dueStatus = statuses.get(member.getId());
                var values = new String[] {
                    MemberNumbers.format(member.getMemberNumber()),
                    member.getName(),
                    member.getPhone(),
                    member.getEmail(),
                    member.getCategory() == null ? null : DueService.label(member.getCategory()),
                    label(member.getStatus()),
                    member.getJoinedOn().toString(),
                    member.getPreferredLanguage() == Language.AR ? "Arabe" : "Français",
                    dueStatus == null ? null : DueService.label(dueStatus)
                };
                for (int column = 0; column < values.length; column++) {
                    if (values[column] != null) {
                        sheet.value(row, column, values[column]);
                    }
                }
                row++;
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        events.publishEvent(new ActivityPerformed(
                        author,
                        "member.registry.exported",
                        MemberService.TYPE,
                        "registry",
                        // Filtres : valeurs d'énumération seulement, jamais de texte libre.
                        "Export du registre des membres : " + rows.size() + " membre(s) (statut : " + filter(status)
                                + ", catégorie : " + filter(category) + ")",
                        clock.instant())
                .withDetail(detail(rows.size(), status, category)));
        return out.toByteArray();
    }

    /** « 12 membres · Actif · Bureau » : ce que montre le journal d'activité (SPEC 011.1). */
    private static String detail(int count, MemberStatus status, MemberCategory category) {
        return count
                + (count > 1 ? " membres" : " membre")
                + (status == null ? "" : " · " + label(status))
                + (category == null ? "" : " · " + DueService.label(category));
    }

    private static String label(MemberStatus status) {
        return status == MemberStatus.ACTIVE ? "Actif" : "Ancien";
    }

    private static String filter(Enum<?> value) {
        return value == null ? "ALL" : value.name();
    }
}
