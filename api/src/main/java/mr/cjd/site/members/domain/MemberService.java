package mr.cjd.site.members.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.InputNormalizer;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.common.PhoneNumbers;
import mr.cjd.site.media.api.PrivateDocuments;
import mr.cjd.site.members.api.MemberAnonymized;
import mr.cjd.site.members.api.MemberBecameFormer;
import mr.cjd.site.members.infra.DueMonthRepository;
import mr.cjd.site.members.infra.DuePaymentRepository;
import mr.cjd.site.members.infra.DueReminderRepository;
import mr.cjd.site.members.infra.DueRepository;
import mr.cjd.site.members.infra.MemberPhotoUndoRepository;
import mr.cjd.site.members.infra.MemberRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Registre des membres (US1, FR-001, FR-007, FR-010). Chaque écriture est inscrite au journal d'activité, sans
 * téléphone ni e-mail ni nom dans le libellé (FR-007) : l'identifiant du membre suffit.
 */
@Service
public class MemberService {

    static final String TYPE = "MEMBER";
    public static final String DUPLICATE_CONTACT = "DUPLICATE_CONTACT";
    private static final String EMAIL = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$";

    private final MemberRepository members;
    private final DueRepository dues;
    private final DueMonthRepository dueMonths;
    private final DuePaymentRepository payments;
    private final DueReminderRepository reminders;
    private final DueFreezer freezer;
    private final ApplicationEventPublisher events;
    private final PrivateDocuments documents;
    private final MemberPhotoUndoRepository photoUndos;
    private final Clock clock;

    MemberService(
            MemberRepository members,
            DueRepository dues,
            DueMonthRepository dueMonths,
            DuePaymentRepository payments,
            DueReminderRepository reminders,
            DueFreezer freezer,
            ApplicationEventPublisher events,
            PrivateDocuments documents,
            MemberPhotoUndoRepository photoUndos,
            Clock clock) {
        this.members = members;
        this.dues = dues;
        this.dueMonths = dueMonths;
        this.payments = payments;
        this.reminders = reminders;
        this.freezer = freezer;
        this.events = events;
        this.documents = documents;
        this.photoUndos = photoUndos;
        this.clock = clock;
    }

    /** Saisie brute de l'écran. */
    public record Input(
            String name,
            String phone,
            String email,
            LocalDate joinedOn,
            String notes,
            MemberCategory category,
            MemberStatus status,
            Set<String> confirmedWarnings,
            Integer version,
            Language preferredLanguage,
            ExemptionChange exemption) {}

    /**
     * Changement d'exemption demandé (FR-001) ; nul = inchangée. {@code reason} est le motif à la pose ; {@code remove}
     * la retire, et {@code mistake} l'annule comme si elle n'avait pas existé.
     */
    public record ExemptionChange(boolean remove, boolean mistake, String reason) {}

    @Transactional(readOnly = true)
    public List<Member> list(MemberStatus status) {
        return status == null
                ? members.findAllByOrderBySearchKeyAsc()
                : members.findByStatusOrderBySearchKeyAsc(status);
    }

    /** Registre filtré (SPEC 014.1) ; chaque critère nul est ignoré. */
    @Transactional(readOnly = true)
    public List<Member> search(String query, MemberStatus status, MemberCategory category) {
        return list(status).stream()
                .filter(m -> category == null || m.getCategory() == category)
                .filter(m -> query == null || MemberSearch.matches(m, query))
                .toList();
    }

    @Transactional(readOnly = true)
    public Member find(UUID id) {
        return members.findById(id).orElseThrow(() -> MemberErrors.notFound("Membre"));
    }

    @Transactional
    public Member create(Input input, UUID author) {
        var fields = check(input, false);
        requireNoDuplicate(null, fields, input.confirmedWarnings());
        var created = Member.create(fields, author, clock.instant());
        created.changeLanguage(input.preferredLanguage(), clock.instant());
        var member = members.saveAndFlush(created);
        log(author, "member.created", member, "Membre ajouté au registre");
        changeExemption(member, input.exemption(), author);
        members.flush();
        return member;
    }

    @Transactional
    public Member edit(UUID id, Input input, UUID author) {
        freezer.lockForChange(id);
        var member = find(id);
        if (input.version() == null || input.version() != member.getVersion()) {
            throw MemberErrors.stale();
        }
        // Membre repris sans téléphone (SPEC 038) : sa fiche s'enregistre sans en inventer un.
        var fields = check(input, member.isPhonePending());
        requireNoDuplicate(id, fields, input.confirmedWarnings());
        var category = member.getCategory();
        if (category != fields.category()) {
            // Les mois déjà dus gardent le montant de l'ancienne catégorie (FR-006).
            freezer.beforeCategoryChange(member);
        }
        var changes = ActivityChange.collect()
                .masked("nom", member.getName(), fields.name())
                .masked("téléphone", member.getPhone(), fields.phone())
                .masked("e-mail", member.getEmail(), fields.email())
                .masked("date d'adhésion", member.getJoinedOn(), fields.joinedOn())
                .masked("notes", member.getNotes(), fields.notes())
                .list();
        member.edit(fields, clock.instant());
        if (category != fields.category()) {
            log(
                    author,
                    "member.category.updated",
                    member,
                    "Catégorie d'un membre : " + DueService.label(category) + " → "
                            + DueService.label(fields.category()),
                    List.of(ActivityChange.of(null, DueService.label(category), DueService.label(fields.category()))));
        }
        if (input.preferredLanguage() != null && input.preferredLanguage() != member.getPreferredLanguage()) {
            member.changeLanguage(input.preferredLanguage(), clock.instant());
            log(author, "member.language.updated", member, "Langue des messages d'un membre modifiée");
        }
        changeExemption(member, input.exemption(), author);
        if (input.status() == MemberStatus.FORMER && member.getStatus() == MemberStatus.ACTIVE) {
            member.markFormer(LocalDate.now(clock), clock.instant());
            log(author, "member.former", member, "Membre passé « Ancien »");
            events.publishEvent(new MemberBecameFormer(member.getId(), author));
        } else if (input.status() == MemberStatus.ACTIVE && member.getStatus() == MemberStatus.FORMER) {
            member.reactivate(clock.instant());
            log(author, "member.reactivated", member, "Membre réactivé");
        }
        members.flush();
        // Catégorie, langue, statut et exemption ont déjà leur propre activité (SPEC 011.1, FR-002).
        if (!changes.isEmpty()) {
            log(author, "member.updated", member, "Fiche d'un membre modifiée", changes);
        }
        return member;
    }

    /** Pose, motif ou retrait de l'exemption (US4) ; le motif, donnée personnelle, n'entre pas au journal. */
    private void changeExemption(Member member, ExemptionChange change, UUID author) {
        if (change == null || (change.remove() && !member.isExempt())) {
            return;
        }
        var today = LocalDate.now(clock);
        if (!change.remove()) {
            var reason = clean("exemption.reason", change.reason(), 500);
            if (reason == null) {
                throw MemberErrors.field("exemption.reason", "Indiquez le motif de l'exemption");
            }
            if (member.isExempt()) {
                if (!reason.equals(member.getExemptReason())) {
                    member.exempt(member.getExemptSince(), reason, clock.instant());
                    log(author, "member.exemption.updated", member, "Motif d'exemption d'un membre modifié");
                }
                return;
            }
            // Vrais montants des mois échus gardés sous l'exemption (R-06).
            freezer.beforeMemberChange(member, FiscalYear.of(today).start());
            member.exempt(today, reason, clock.instant());
            log(author, "member.exemption.set", member, "Membre exempté de cotisation");
        } else if (change.mistake()) {
            if (FiscalYear.of(member.getExemptSince()).start()
                    != FiscalYear.of(today).start()) {
                throw MemberErrors.conflict(
                        "EXEMPTION_OLD",
                        "Cette exemption date d'un exercice antérieur : elle se retire à partir de ce mois.");
            }
            freezer.cancelExemption(member);
            member.clearExemption(clock.instant());
            log(author, "member.exemption.cancelled", member, "Exemption posée par erreur annulée");
        } else {
            freezer.endExemption(member);
            member.clearExemption(clock.instant());
            log(author, "member.exemption.removed", member, "Exemption d'un membre retirée à partir de ce mois");
        }
    }

    /** Suppression d'un membre ajouté par erreur ; refusée dès qu'il a un paiement (US1-5, FR-010). */
    @Transactional
    public void delete(UUID id, UUID author) {
        freezer.lockForChange(id);
        var member = find(id);
        if (payments.existsForMember(id)) {
            throw MemberErrors.conflict(
                    "HAS_PAYMENTS",
                    "Ce membre a des paiements : il ne peut pas être supprimé. Passez-le en « Ancien ».");
        }
        var photos = photoFiles(member);
        dueMonths.deleteOfMember(id);
        dues.deleteByMemberId(id);
        members.delete(member);
        members.flush();
        afterCommit(() -> photos.forEach(documents::deleteQuietly));
        log(author, "member.deleted", member, "Membre supprimé du registre");
    }

    /** Effacement sur demande (FR-007) : suppression sans paiement, anonymisation sinon. */
    @Transactional
    public Member anonymize(UUID id, UUID admin) {
        freezer.lockForChange(id);
        var member = find(id);
        var wasActive = member.getStatus() == MemberStatus.ACTIVE;
        var photos = photoFiles(member);
        photoUndos.findById(id).ifPresent(photoUndos::delete);
        member.anonymize(LocalDate.now(clock), clock.instant());
        members.flush();
        payments.eraseNotesOfMember(id);
        dues.eraseReasonsOfMember(id);
        reminders.deleteOfMember(id);
        log(admin, "member.anonymized", member, "Membre anonymisé à sa demande");
        if (wasActive) {
            events.publishEvent(new MemberBecameFormer(member.getId(), admin));
        }
        events.publishEvent(new MemberAnonymized(member.getId(), member.getName()));
        afterCommit(() -> photos.forEach(documents::deleteQuietly));
        return member;
    }

    /** Tous les fichiers de la photo d'un membre, état précédent compris (SPEC 021.2). */
    private List<String> photoFiles(Member member) {
        return Stream.concat(
                        member.photo().files(),
                        photoUndos.findById(member.getId()).stream()
                                .flatMap(undo -> undo.photo().files()))
                .distinct()
                .toList();
    }

    /** Export des données d'un membre (droit d'accès, FR-007), inscrit au journal. */
    @Transactional
    public Member export(UUID id, UUID author) {
        var member = find(id);
        log(author, "member.exported", member, "Export des données d'un membre");
        return member;
    }

    private Member.Fields check(Input input, boolean phoneOptional) {
        var name = clean("name", input.name(), 120);
        if (name == null) {
            throw MemberErrors.field("name", "Saisissez le nom du membre");
        }
        String phone = null;
        if (input.phone() != null && !input.phone().isBlank()) {
            var number = PhoneNumbers.anyCountry(input.phone());
            if (number.isError()) {
                throw MemberErrors.field("phone", number.error());
            }
            phone = number.value();
        } else if (!phoneOptional) {
            throw MemberErrors.field("phone", "Saisissez le numéro de téléphone");
        }
        var email = clean("email", input.email(), 254);
        if (email != null && !email.matches(EMAIL)) {
            throw MemberErrors.field("email", "Adresse e-mail invalide");
        }
        if (input.joinedOn() == null) {
            throw MemberErrors.field("joinedOn", "Indiquez la date d'adhésion");
        }
        if (input.joinedOn().isAfter(LocalDate.now(clock))) {
            throw MemberErrors.field("joinedOn", "La date d'adhésion ne peut pas être dans le futur");
        }
        var notes = cleanMultiline(input.notes(), 1000);
        return new Member.Fields(
                name, phone, email == null ? null : email.toLowerCase(), input.joinedOn(), notes, input.category());
    }

    static String clean(String field, String value, int max) {
        if (value == null) {
            return null;
        }
        var normalized = InputNormalizer.normalize(value);
        if (normalized.forbidden()) {
            throw MemberErrors.field(field, "Ce champ contient des caractères non autorisés");
        }
        var text = normalized.value() == null ? "" : normalized.value().strip();
        if (text.isEmpty()) {
            return null;
        }
        if (InputNormalizer.length(text) > max) {
            throw MemberErrors.field(field, "Ce champ ne doit pas dépasser " + max + " caractères");
        }
        return text;
    }

    private static String cleanMultiline(String value, int max) {
        if (value == null) {
            return null;
        }
        var normalized = InputNormalizer.normalizeMultiline(value);
        if (normalized.forbidden()) {
            throw MemberErrors.field("notes", "Ce champ contient des caractères non autorisés");
        }
        var text = normalized.value() == null ? "" : normalized.value().strip();
        if (text.isEmpty()) {
            return null;
        }
        if (InputNormalizer.length(text) > max) {
            throw MemberErrors.field("notes", "Les notes ne doivent pas dépasser " + max + " caractères");
        }
        return text;
    }

    /** Doublon de téléphone ou d'e-mail : avertissement confirmable, avec la fiche existante (US1-2). */
    private void requireNoDuplicate(UUID id, Member.Fields fields, Set<String> confirmed) {
        if (confirmed != null && confirmed.contains(DUPLICATE_CONTACT)) {
            return;
        }
        var same = new java.util.ArrayList<Member>();
        if (fields.phone() != null) {
            same.addAll(members.findByPhoneAndAnonymizedAtIsNull(fields.phone()));
        }
        if (fields.email() != null) {
            same.addAll(members.findByEmailAndAnonymizedAtIsNull(fields.email()));
        }
        same.removeIf(m -> m.getId().equals(id));
        if (!same.isEmpty()) {
            var message = "Doublon possible : ce téléphone ou cet e-mail est déjà utilisé par un autre membre.";
            throw new ApiError(HttpStatus.CONFLICT, "Confirmation demandée", message)
                    .with("code", DUPLICATE_CONTACT)
                    .with("existingMemberId", same.getFirst().getId())
                    .with("warnings", List.of(Map.of("code", DUPLICATE_CONTACT, "message", message)));
        }
    }

    private void log(UUID author, String action, Member member, String label) {
        log(author, action, member, label, List.of());
    }

    /** Le membre est désigné par son numéro, jamais par son nom (SPEC 011.1, FR-006). */
    private void log(UUID author, String action, Member member, String label, List<ActivityChange> changes) {
        events.publishEvent(
                new ActivityPerformed(author, action, TYPE, member.getId().toString(), label, clock.instant())
                        .withDetail(MemberNumbers.orUnnamed(member.getMemberNumber()))
                        .withChanges(changes));
    }

    /** Fichier supprimé seulement une fois la transaction validée : une annulation ne perd pas la photo. */
    static void afterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    /** Après validation : {@code onCommit} ; après annulation : {@code onRollback} (fichier orphelin retiré). */
    static void afterCommitOrRollback(Runnable onCommit, Runnable onRollback) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status == STATUS_COMMITTED) {
                        onCommit.run();
                    } else {
                        onRollback.run();
                    }
                }
            });
        } else {
            onCommit.run();
        }
    }
}
