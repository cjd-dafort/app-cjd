package mr.cjd.site.auth.domaine;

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
@Table(name = "utilisateur")
public class Utilisateur {

    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String nom;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private StatutUtilisateur statut;

    @Column(name = "mot_de_passe_hash")
    private String motDePasseHash;

    @Column(name = "derniere_activite")
    private Instant derniereActivite;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    protected Utilisateur() {}

    private Utilisateur(String email, String nom, Role role, StatutUtilisateur statut, Instant maintenant) {
        this.email = normaliser(email);
        this.nom = nom.strip();
        this.role = role;
        this.statut = statut;
        this.createdAt = maintenant;
        this.updatedAt = maintenant;
    }

    /** Compte créé par une invitation : il devient actif à l'ouverture du lien. */
    public static Utilisateur invite(String email, String nom, Role role, Instant maintenant, UUID parAdministrateur) {
        var utilisateur = new Utilisateur(email, nom, role, StatutUtilisateur.INVITE, maintenant);
        utilisateur.updatedBy = parAdministrateur;
        return utilisateur;
    }

    /** Compte déjà actif (amorçage du premier administrateur, tests). */
    public static Utilisateur actif(String email, String nom, Role role, Instant maintenant) {
        return new Utilisateur(email, nom, role, StatutUtilisateur.ACTIF, maintenant);
    }

    /** Trim + minuscules : forme unique de comparaison des adresses (R-11). */
    public static String normaliser(String email) {
        return email == null ? "" : email.strip().toLowerCase(Locale.ROOT);
    }

    public void activer(Instant maintenant) {
        this.statut = StatutUtilisateur.ACTIF;
        this.updatedAt = maintenant;
    }

    public void changerRole(Role nouveauRole, Instant maintenant, UUID par) {
        this.role = nouveauRole;
        marquerModifie(maintenant, par);
    }

    public void desactiver(Instant maintenant, UUID par) {
        this.statut = StatutUtilisateur.DESACTIVE;
        marquerModifie(maintenant, par);
    }

    /**
     * Réactive un compte désactivé. Un compte qui ne s'est jamais connecté redevient « Invité » (il doit ouvrir une
     * invitation) ; les autres redeviennent « Actif » avec leur rôle et leur mot de passe d'avant.
     */
    public void reactiver(Instant maintenant, UUID par) {
        this.statut = derniereActivite == null ? StatutUtilisateur.INVITE : StatutUtilisateur.ACTIF;
        marquerModifie(maintenant, par);
    }

    private void marquerModifie(Instant maintenant, UUID par) {
        this.updatedAt = maintenant;
        this.updatedBy = par;
    }

    public boolean estAdministrateurActif() {
        return role == Role.ADMIN && statut == StatutUtilisateur.ACTIF;
    }

    /** Enregistre le hash (jamais le mot de passe en clair) d'un nouveau mot de passe. */
    public void definirMotDePasse(String hash, Instant maintenant) {
        this.motDePasseHash = hash;
        this.updatedAt = maintenant;
        this.updatedBy = this.id;
    }

    public void enregistrerActivite(Instant maintenant) {
        this.derniereActivite = maintenant;
    }

    public MethodeConnexion methodeConnexion() {
        return motDePasseHash == null ? MethodeConnexion.LIEN : MethodeConnexion.MOT_DE_PASSE;
    }

    /** Initiales calculées à l'affichage, jamais stockées (data-model.md). */
    public String initiales() {
        var mots = nom.strip().split("\\s+");
        var initiales = new StringBuilder();
        for (var mot : mots) {
            if (!mot.isEmpty() && initiales.length() < 2) {
                initiales.appendCodePoint(Character.toUpperCase(mot.codePointAt(0)));
            }
        }
        return initiales.toString();
    }

    public boolean estActif() {
        return statut == StatutUtilisateur.ACTIF;
    }

    public UUID getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getNom() {
        return nom;
    }

    public Role getRole() {
        return role;
    }

    public StatutUtilisateur getStatut() {
        return statut;
    }

    public String getMotDePasseHash() {
        return motDePasseHash;
    }

    public Instant getDerniereActivite() {
        return derniereActivite;
    }
}
