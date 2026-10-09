package mr.cjd.site.commun;

import jakarta.persistence.Column;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

/**
 * Socle des contenus à version de travail et version publiée (spec technique §7.3). Il porte l'état, le numéro de
 * version (verrou optimiste) et la trace du dernier auteur ; le brouillon, lui, reste dans la sous-classe pour garder
 * son type (R-02). Les sous-classes décident quand l'état change.
 */
@MappedSuperclass
public abstract class ContenuPubliable {

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private StatutPublication statut = StatutPublication.BROUILLON;

    @Version
    @Column(nullable = false)
    private int version;

    @Column(name = "modifie_par")
    private UUID modifiePar;

    @Column(name = "modifie_le")
    private Instant modifieLe;

    @Column(name = "publie_par")
    private UUID publiePar;

    @Column(name = "publie_le")
    private Instant publieLe;

    public StatutPublication getStatut() {
        return statut;
    }

    public int getVersion() {
        return version;
    }

    public UUID getModifiePar() {
        return modifiePar;
    }

    public Instant getModifieLe() {
        return modifieLe;
    }

    public UUID getPubliePar() {
        return publiePar;
    }

    public Instant getPublieLe() {
        return publieLe;
    }

    /** Vrai si le contenu a déjà été publié au moins une fois. */
    public boolean estPublie() {
        return publieLe != null;
    }

    protected void definirStatut(StatutPublication statut) {
        this.statut = statut;
    }

    protected void tracerModification(UUID acteur, Instant quand) {
        this.modifiePar = acteur;
        this.modifieLe = quand;
    }

    protected void tracerPublication(UUID acteur, Instant quand) {
        this.publiePar = acteur;
        this.publieLe = quand;
    }
}
