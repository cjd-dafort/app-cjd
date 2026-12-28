package mr.cjd.site.team.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.UuidGenerator;

/**
 * Un membre du bureau (SPEC 007). Publié dès l'enregistrement : pas de version de travail. Seules les colonnes modifiées
 * sont écrites : un enregistrement ne rétablit pas le lien vers une fiche du registre supprimée entre-temps.
 */
@Entity
@DynamicUpdate
@Table(name = "board_member")
public class BoardMember {

    public enum Status {
        ACTIVE,
        FORMER
    }

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Column(name = "role_fr")
    private String roleFr;

    @Column(name = "role_ar")
    private String roleAr;

    /** « Années au bureau » (SPEC 033), jamais publiées sur le site. */
    @Column(name = "term_years")
    private String termYears;

    @Column(name = "portrait_id")
    private UUID portraitId;

    /** Fiche du registre liée (SPEC 007.1), facultative ; montrée aux seuls administrateurs. */
    @Column(name = "registry_member_id")
    private UUID registryMemberId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status = Status.ACTIVE;

    @Column(nullable = false)
    private int position;

    @Version
    @Column(nullable = false)
    private int version;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected BoardMember() {}

    public static BoardMember create(
            String name, String roleFr, String roleAr, UUID portraitId, int position, UUID actor, Instant when) {
        var member = new BoardMember();
        member.name = name;
        member.roleFr = roleFr;
        member.roleAr = roleAr;
        member.portraitId = portraitId;
        member.position = position;
        member.createdBy = actor;
        member.createdAt = when;
        member.updatedBy = actor;
        member.updatedAt = when;
        return member;
    }

    public void edit(String name, String roleFr, String roleAr, UUID portraitId, UUID actor, Instant when) {
        this.name = name;
        this.roleFr = roleFr;
        this.roleAr = roleAr;
        this.portraitId = portraitId;
        trace(actor, when);
    }

    public void recordTermYears(String termYears) {
        this.termYears = termYears;
    }

    /** Lie le membre à une fiche du registre, ou retire le lien ({@code null}). */
    public void linkRegistryMember(UUID registryMemberId) {
        this.registryMemberId = registryMemberId;
    }

    /** Change le statut ; un retour à « Actif » prend la dernière place (position fournie). */
    public void changeStatus(Status status, int position, UUID actor, Instant when) {
        this.status = status;
        this.position = position;
        trace(actor, when);
    }

    /** Réglage de liste : ni version ni auteur ne changent (comme pour les actions). */
    public void moveTo(int position) {
        this.position = position;
    }

    private void trace(UUID actor, Instant when) {
        this.updatedBy = actor;
        this.updatedAt = when;
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getRoleFr() {
        return roleFr;
    }

    public String getRoleAr() {
        return roleAr;
    }

    public String getTermYears() {
        return termYears;
    }

    public UUID getPortraitId() {
        return portraitId;
    }

    public UUID getRegistryMemberId() {
        return registryMemberId;
    }

    public Status getStatus() {
        return status;
    }

    public int getPosition() {
        return position;
    }

    public int getVersion() {
        return version;
    }

    public UUID getUpdatedBy() {
        return updatedBy;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
