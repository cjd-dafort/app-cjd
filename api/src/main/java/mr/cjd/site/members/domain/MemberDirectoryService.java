package mr.cjd.site.members.domain;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.members.api.MemberDirectory;
import mr.cjd.site.members.infra.MemberRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
class MemberDirectoryService implements MemberDirectory {

    /** Mois de l'exercice en toutes lettres, de septembre à août. */
    static final List<String> MONTHS = List.of(
            "septembre",
            "octobre",
            "novembre",
            "décembre",
            "janvier",
            "février",
            "mars",
            "avril",
            "mai",
            "juin",
            "juillet",
            "août");

    private final MemberRepository members;
    private final DueService dues;
    private final MemberPhotoService photos;
    private final JdbcTemplate jdbc;

    MemberDirectoryService(MemberRepository members, DueService dues, MemberPhotoService photos, JdbcTemplate jdbc) {
        this.members = members;
        this.dues = dues;
        this.photos = photos;
        this.jdbc = jdbc;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<MemberSummary> find(UUID id) {
        return members.findById(id).map(MemberDirectoryService::summary);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MemberSummary> identified() {
        return members.findAll().stream()
                .filter(m -> !m.isAnonymized())
                .sorted(java.util.Comparator.comparing(Member::getName, String.CASE_INSENSITIVE_ORDER))
                .map(MemberDirectoryService::summary)
                .toList();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<MemberSummary> lockIdentified(UUID id) {
        return members.lockForShare(id)
                .flatMap(members::findById)
                .filter(m -> !m.isAnonymized())
                .map(MemberDirectoryService::summary);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<String> whatsappNumber(UUID id) {
        return members.findById(id).map(Member::getPhone).flatMap(MemberDirectoryService::whatsapp);
    }

    /** {@code 36000000} devient {@code 22236000000} ; {@code +33612345678} devient {@code 33612345678}. */
    static Optional<String> whatsapp(String phone) {
        if (phone == null || phone.isBlank()) {
            return Optional.empty();
        }
        var digits = phone.replaceAll("[^0-9]", "");
        if (phone.startsWith("+")) {
            return digits.isEmpty() ? Optional.empty() : Optional.of(digits);
        }
        return digits.length() == 8 ? Optional.of("222" + digits) : Optional.empty();
    }

    static MemberSummary summary(Member m) {
        return new MemberSummary(
                m.getId(),
                m.getName(),
                m.getStatus() == MemberStatus.ACTIVE,
                m.getCategory() == null ? null : m.getCategory().name(),
                DueService.label(m.getCategory()),
                m.getMemberNumber(),
                m.getPhotoKey() != null);
    }

    @Override
    @Transactional(readOnly = true)
    public Eligibility eligibility(UUID id) {
        var member = members.findById(id).orElseThrow(() -> MemberErrors.notFound("Membre"));
        int year = dues.currentYear();
        if (member.getStatus() != MemberStatus.ACTIVE) {
            return new Eligibility(
                    year, null, false, "Ce membre est « Ancien » : il ne peut pas recevoir de carte.", null, null);
        }
        var line = dues.currentLine(id).orElse(null);
        if (line == null) {
            return new Eligibility(year, null, false, "Cotisation de l'exercice introuvable.", null, null);
        }
        var status = line.status();
        return switch (status) {
            case UP_TO_DATE, EXEMPT -> new Eligibility(year, status.name(), true, null, null, paidThrough(line));
            case UNKNOWN_AMOUNT ->
                new Eligibility(
                        year,
                        status.name(),
                        false,
                        member.getCategory() == null
                                ? "Catégorie à compléter sur la fiche du membre : la carte attend son montant."
                                : "Barème de cotisation à confirmer : la carte attend son montant.",
                        null,
                        null);
            case PARTIAL, LATE -> new Eligibility(year, status.name(), false, dueReason(line), dueSummary(line), null);
        };
    }

    /** « Cotisation d'octobre due : 500 MRU » (maquette BO-Mobile-Carte) ; plusieurs mois : « depuis octobre ». */
    static String dueReason(DueService.Line line) {
        var months = line.dueMonths() == null ? List.<Integer>of() : line.dueMonths();
        var amount = amount(line.remainingDue());
        if (months.isEmpty()) {
            return "Cotisation due : " + amount + " MRU";
        }
        var first = MONTHS.get(months.getFirst());
        if (months.size() == 1) {
            return "Cotisation " + of(first) + " due : " + amount + " MRU";
        }
        return "Cotisations dues depuis " + first + " : " + amount + " MRU";
    }

    private static final List<String> SHORT_MONTHS =
            List.of("sept.", "oct.", "nov.", "déc.", "janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août");

    /** Dernier mois payé d'un membre à jour (« À jour · déc. », planche BO-Mobile-Carte). */
    private static String paidThrough(DueService.Line line) {
        return line.status() == DueStatus.UP_TO_DATE && line.paidThrough() != null
                ? SHORT_MONTHS.get(line.paidThrough())
                : null;
    }

    /** « En retard · doit sept. et oct. » ou « Partiel · reste 200 MRU sur oct. » (planche BO-PC-Cartes). */
    static String dueSummary(DueService.Line line) {
        var months = line.dueMonths() == null
                ? List.<String>of()
                : line.dueMonths().stream().map(SHORT_MONTHS::get).toList();
        var list = months.size() < 2
                ? String.join("", months)
                : String.join(", ", months.subList(0, months.size() - 1)) + " et " + months.getLast();
        if (line.status() == DueStatus.PARTIAL) {
            var rest = "Partiel · reste " + amount(line.remainingDue()) + " MRU";
            return list.isEmpty() ? rest : rest + " sur " + list;
        }
        return list.isEmpty() ? "En retard · doit " + amount(line.remainingDue()) + " MRU" : "En retard · doit " + list;
    }

    private static String amount(Number value) {
        return String.format(java.util.Locale.FRANCE, "%,d", value)
                .replace(' ', ' ')
                .replace(' ', ' ');
    }

    private static String of(String month) {
        return "aeiouyéè".indexOf(month.charAt(0)) >= 0 ? "d'" + month : "de " + month;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public int assignMemberNumber(UUID id) {
        var member = members.findById(id).orElseThrow(() -> MemberErrors.notFound("Membre"));
        if (member.getMemberNumber() == null) {
            Integer next = jdbc.queryForObject("select nextval('member_number_seq')", Integer.class);
            member.assignMemberNumber(next);
            members.flush();
        }
        return member.getMemberNumber();
    }

    @Override
    public Optional<byte[]> photo(UUID id) {
        return photos.read(id);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> currentDueStatuses() {
        return dues.currentStatuses().entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue().name()));
    }

    @Override
    public int currentFiscalYear() {
        return dues.currentYear();
    }
}
