package mr.cjd.site.members.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.text.Normalizer;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;
import mr.cjd.site.common.Language;
import org.hibernate.annotations.UuidGenerator;

/**
 * Membre du registre (FR-001) : données personnelles limitées au strict nécessaire (FR-007). Un membre qui a des
 * paiements ne se supprime pas : il passe « Ancien », ou il est anonymisé à sa demande.
 */
@Entity
@Table(name = "member")
public class Member {

    public static final String ANONYMIZED_NAME = "Membre anonymisé";

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false)
    private String name;

    private String phone;

    /** Membre repris sans téléphone (SPEC 038) : affiché « [À CONFIRMER] » jusqu'à la saisie du numéro. */
    @Column(name = "phone_pending", nullable = false)
    private boolean phonePending;

    private String email;

    @Column(name = "joined_on", nullable = false)
    private LocalDate joinedOn;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MemberStatus status;

    @Column(name = "left_at")
    private LocalDate leftAt;

    private String notes;

    @Enumerated(EnumType.STRING)
    private MemberCategory category;

    /** Langue des messages (reçu, relance) ; français par défaut (FR-001). */
    @Enumerated(EnumType.STRING)
    @Column(name = "preferred_language", nullable = false)
    private Language preferredLanguage = Language.FR;

    /** Début de l'exemption (jour, dans l'exercice de la pose) ; nul = non exempté. Renseigné avec le motif. */
    @Column(name = "exempt_since")
    private LocalDate exemptSince;

    @Column(name = "exempt_reason")
    private String exemptReason;

    @Column(name = "anonymized_at")
    private Instant anonymizedAt;

    @Column(name = "search_key", nullable = false)
    private String searchKey;

    @Column(name = "created_by", nullable = false, updatable = false)
    private UUID createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Numéro de membre permanent (SPEC 021, FR-001), attribué à la première carte. */
    @Column(name = "member_number", updatable = true)
    private Integer memberNumber;

    /** Clé de la photo dans l'espace privé des médias (SPEC 021, FR-010) ; nulle = initiales. */
    @Column(name = "photo_key")
    private String photoKey;

    /** Original de la photo et cadrage 4:5 (SPEC 021.2). */
    @Column(name = "photo_original_key")
    private String photoOriginalKey;

    @Column(name = "photo_crop_x")
    private Integer photoCropX;

    @Column(name = "photo_crop_y")
    private Integer photoCropY;

    @Column(name = "photo_crop_w")
    private Integer photoCropW;

    @Column(name = "photo_crop_h")
    private Integer photoCropH;

    @Column(name = "photo_revision", nullable = false)
    private int photoRevision;

    @Version
    private int version;

    protected Member() {}

    /** Champs saisis, déjà contrôlés et normalisés par {@link MemberService}. */
    public record Fields(
            String name, String phone, String email, LocalDate joinedOn, String notes, MemberCategory category) {}

    public static Member create(Fields fields, UUID author, Instant now) {
        var member = new Member();
        member.apply(fields);
        member.status = MemberStatus.ACTIVE;
        member.createdBy = author;
        member.createdAt = now;
        member.updatedAt = now;
        return member;
    }

    /** Membre repris des classeurs du club (SPEC 038) : numéro d'origine gardé, téléphone parfois absent. */
    static Member imported(Fields fields, int number, UUID author, Instant now) {
        var member = create(fields, author, now);
        member.memberNumber = number;
        member.phonePending = fields.phone() == null;
        return member;
    }

    public void edit(Fields fields, Instant now) {
        requireNotAnonymized();
        apply(fields);
        this.updatedAt = now;
    }

    /** Passage « Ancien » (US1-4) : sort des cotisations à venir, reste dans l'historique. */
    public void markFormer(LocalDate today, Instant now) {
        requireNotAnonymized();
        if (status == MemberStatus.FORMER) {
            return;
        }
        this.status = MemberStatus.FORMER;
        this.leftAt = today;
        this.updatedAt = now;
    }

    public void reactivate(Instant now) {
        requireNotAnonymized();
        this.status = MemberStatus.ACTIVE;
        this.leftAt = null;
        this.updatedAt = now;
    }

    /** Effacement sur demande d'un membre qui a des paiements (FR-007) : irréversible, la caisse reste intacte. */
    public void anonymize(LocalDate today, Instant now) {
        requireNotAnonymized();
        this.name = ANONYMIZED_NAME;
        this.phone = null;
        this.phonePending = false;
        this.email = null;
        this.notes = null;
        apply(MemberPhoto.NONE);
        this.photoRevision++;
        if (exemptSince != null) {
            this.exemptReason = "Motif effacé";
        }
        this.searchKey = searchKey(ANONYMIZED_NAME);
        if (status == MemberStatus.ACTIVE) {
            this.status = MemberStatus.FORMER;
            this.leftAt = today;
        }
        this.anonymizedAt = now;
        this.updatedAt = now;
    }

    public void changeLanguage(Language language, Instant now) {
        requireNotAnonymized();
        this.preferredLanguage = language == null ? Language.FR : language;
        this.updatedAt = now;
    }

    /** Pose de l'exemption : motif obligatoire, effet à partir du jour donné (FR-001, US4). */
    public void exempt(LocalDate since, String reason, Instant now) {
        requireNotAnonymized();
        this.exemptSince = since;
        this.exemptReason = reason;
        this.updatedAt = now;
    }

    public void clearExemption(Instant now) {
        this.exemptSince = null;
        this.exemptReason = null;
        this.updatedAt = now;
    }

    /** Attribue le numéro une seule fois ; un numéro existant ne change jamais (SPEC 021, FR-001). */
    public void assignMemberNumber(int number) {
        if (memberNumber == null) {
            this.memberNumber = number;
        }
    }

    public MemberPhoto photo() {
        return new MemberPhoto(
                photoKey,
                photoOriginalKey,
                photoCropW == null ? null : new MemberPhoto.Crop(photoCropX, photoCropY, photoCropW, photoCropH));
    }

    /** Pose, recadre ou retire la photo ; la révision repère un changement fait entre-temps. */
    void changePhoto(MemberPhoto photo, Instant now) {
        requireNotAnonymized();
        apply(photo);
        this.photoRevision++;
        this.updatedAt = now;
    }

    private void apply(MemberPhoto photo) {
        this.photoKey = photo.key();
        this.photoOriginalKey = photo.originalKey();
        var crop = photo.crop();
        this.photoCropX = crop == null ? null : crop.x();
        this.photoCropY = crop == null ? null : crop.y();
        this.photoCropW = crop == null ? null : crop.w();
        this.photoCropH = crop == null ? null : crop.h();
    }

    public int getPhotoRevision() {
        return photoRevision;
    }

    private void requireNotAnonymized() {
        if (anonymizedAt != null) {
            throw MemberErrors.conflict("ANONYMIZED", "Ce membre a été anonymisé : sa fiche ne se modifie plus.");
        }
    }

    private void apply(Fields fields) {
        this.name = fields.name();
        this.phone = fields.phone();
        this.phonePending &= fields.phone() == null;
        this.email = fields.email();
        this.joinedOn = fields.joinedOn();
        this.notes = fields.notes();
        this.category = fields.category();
        this.searchKey = searchKey(fields.name());
    }

    /** Repris sans téléphone : {@code [À CONFIRMER]} (SPEC 038). */
    public boolean isPhonePending() {
        return phonePending;
    }

    /** Clé de recherche : minuscules, sans accents ni signes diacritiques (arabe compris). */
    public static String searchKey(String text) {
        var decomposed = Normalizer.normalize(text == null ? "" : text, Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT).strip();
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getPhone() {
        return phone;
    }

    public String getEmail() {
        return email;
    }

    public LocalDate getJoinedOn() {
        return joinedOn;
    }

    public MemberStatus getStatus() {
        return status;
    }

    public LocalDate getLeftAt() {
        return leftAt;
    }

    public MemberCategory getCategory() {
        return category;
    }

    public String getNotes() {
        return notes;
    }

    public Language getPreferredLanguage() {
        return preferredLanguage;
    }

    public LocalDate getExemptSince() {
        return exemptSince;
    }

    public String getExemptReason() {
        return exemptReason;
    }

    public boolean isExempt() {
        return exemptSince != null;
    }

    public boolean isAnonymized() {
        return anonymizedAt != null;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Integer getMemberNumber() {
        return memberNumber;
    }

    public String getPhotoKey() {
        return photoKey;
    }

    public int getVersion() {
        return version;
    }
}
