package mr.cjd.site.auth.domaine;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/** Jeton à usage unique envoyé par e-mail ; seul son hash SHA-256 est stocké (R-02). */
@Entity
@Table(name = "jeton_connexion")
public class JetonConnexion {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "utilisateur_id", nullable = false)
    private UUID utilisateurId;

    @Column(name = "jeton_hash", nullable = false, unique = true)
    private byte[] jetonHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TypeJeton type;

    @Column(name = "expire_le", nullable = false)
    private Instant expireLe;

    @Column(name = "utilise_le")
    private Instant utiliseLe;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected JetonConnexion() {}

    public JetonConnexion(UUID utilisateurId, byte[] jetonHash, TypeJeton type, Instant expireLe, Instant maintenant) {
        this.utilisateurId = utilisateurId;
        this.jetonHash = jetonHash;
        this.type = type;
        this.expireLe = expireLe;
        this.createdAt = maintenant;
    }

    /** Valable tant qu'il n'est ni utilisé ni expiré. */
    public boolean estValide(Instant maintenant) {
        return utiliseLe == null && expireLe.isAfter(maintenant);
    }

    public UUID getId() {
        return id;
    }

    public UUID getUtilisateurId() {
        return utilisateurId;
    }

    public TypeJeton getType() {
        return type;
    }

    public Instant getExpireLe() {
        return expireLe;
    }
}
