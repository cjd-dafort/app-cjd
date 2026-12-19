package mr.cjd.site.auth.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/** Membre du bureau pouvant se connecter au backoffice. */
@Entity
@Table(name = "users")
public class User {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private UserStatus status;

    @Column(name = "password_hash")
    private String passwordHash;

    @Column(name = "last_activity")
    private Instant lastActivity;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    protected User() {}

    private User(String email, String name, Role role, UserStatus status, Instant now) {
        this.email = normalize(email);
        this.name = name.strip();
        this.role = role;
        this.status = status;
        this.createdAt = now;
        this.updatedAt = now;
    }

    /** Compte créé par une invitation : il devient actif à l'ouverture du lien. */
    public static User invited(String email, String name, Role role, Instant now, UUID byAdmin) {
        var user = new User(email, name, role, UserStatus.INVITED, now);
        user.updatedBy = byAdmin;
        return user;
    }

    /** Compte déjà actif (amorçage du premier administrateur, tests). */
    public static User active(String email, String name, Role role, Instant now) {
        return new User(email, name, role, UserStatus.ACTIVE, now);
    }

    /** Trim + minuscules : forme unique de comparaison des adresses (R-11). */
    public static String normalize(String email) {
        return email == null ? "" : email.strip().toLowerCase(Locale.ROOT);
    }

    /** Le nom est rogné ; 1 à 100 caractères (vérifié par l'appelant). */
    public void rename(String newName, Instant now) {
        this.name = newName.strip();
        this.updatedAt = now;
        this.updatedBy = this.id;
    }

    public void activate(Instant now) {
        this.status = UserStatus.ACTIVE;
        this.updatedAt = now;
    }

    public void changeRole(Role newRole, Instant now, UUID by) {
        this.role = newRole;
        markUpdated(now, by);
    }

    public void disable(Instant now, UUID by) {
        this.status = UserStatus.DISABLED;
        markUpdated(now, by);
    }

    /**
     * Réactive un compte désactivé. Un compte qui ne s'est jamais connecté redevient « Invité » (il doit ouvrir une
     * invitation) ; les autres redeviennent « Actif » avec leur rôle et leur mot de passe d'avant.
     */
    public void reactivate(Instant now, UUID by) {
        this.status = lastActivity == null ? UserStatus.INVITED : UserStatus.ACTIVE;
        markUpdated(now, by);
    }

    private void markUpdated(Instant now, UUID by) {
        this.updatedAt = now;
        this.updatedBy = by;
    }

    public boolean isActiveAdmin() {
        return role == Role.ADMIN && status == UserStatus.ACTIVE;
    }

    /** Enregistre le hash (jamais le mot de passe en clair) d'un nouveau mot de passe. */
    public void definePassword(String hash, Instant now) {
        this.passwordHash = hash;
        this.updatedAt = now;
        this.updatedBy = this.id;
    }

    public void saveActivity(Instant now) {
        this.lastActivity = now;
    }

    public LoginMethod loginMethod() {
        return passwordHash == null ? LoginMethod.LINK : LoginMethod.PASSWORD;
    }

    /** Initiales calculées à l'affichage, jamais stockées (data-model.md). */
    public String initials() {
        var words = name.strip().split("\\s+");
        var initials = new StringBuilder();
        for (var word : words) {
            if (!word.isEmpty() && initials.length() < 2) {
                initials.appendCodePoint(Character.toUpperCase(word.codePointAt(0)));
            }
        }
        return initials.toString();
    }

    public boolean isActive() {
        return status == UserStatus.ACTIVE;
    }

    public UUID getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getName() {
        return name;
    }

    public Role getRole() {
        return role;
    }

    public UserStatus getStatus() {
        return status;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public Instant getLastActivity() {
        return lastActivity;
    }
}
