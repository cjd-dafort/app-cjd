package mr.cjd.site.parametres.domaine;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/**
 * Valeur d'un paramètre. Les métadonnées (groupe, type, repère…) viennent du catalogue {@link CleParametre}, pas de
 * cette entité. La ligne existe dès la migration ; seule la valeur change.
 */
@Entity
@Table(name = "parametre")
public class Parametre {

    @Id
    private String cle;

    @Column
    private String valeur;

    @Column(name = "modifie_par")
    private UUID modifiePar;

    @Column(name = "modifie_le")
    private Instant modifieLe;

    protected Parametre() {}

    public CleParametre catalogue() {
        return CleParametre.depuis(cle).orElseThrow(() -> new IllegalStateException("Clé hors catalogue : " + cle));
    }

    public String getCle() {
        return cle;
    }

    /** Valeur enregistrée, ou {@code null} si le paramètre est vide. */
    public String getValeur() {
        return valeur;
    }

    public UUID getModifiePar() {
        return modifiePar;
    }

    public Instant getModifieLe() {
        return modifieLe;
    }

    /** Vide, ou encore un repère {@code […]} à la place d'une vraie valeur. */
    public boolean vide() {
        return valeur == null || valeur.isBlank() || estRepere(valeur);
    }

    /** À renseigner : obligatoire et vide (R-09). Calculé, jamais stocké. */
    public boolean aCompleter() {
        return catalogue().obligatoire() && vide();
    }

    /** Remplace la valeur (déjà normalisée) ; renvoie {@code false} si elle était identique. */
    public boolean definir(String nouvelleValeur, UUID acteur, Instant maintenant) {
        if (java.util.Objects.equals(valeur, nouvelleValeur)) {
            return false;
        }
        this.valeur = nouvelleValeur;
        this.modifiePar = acteur;
        this.modifieLe = maintenant;
        return true;
    }

    static boolean estRepere(String texte) {
        var t = texte.strip();
        return t.length() >= 2 && t.startsWith("[") && t.endsWith("]");
    }
}
