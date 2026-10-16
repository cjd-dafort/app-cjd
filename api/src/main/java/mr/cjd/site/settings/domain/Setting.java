package mr.cjd.site.settings.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/**
 * Valeur d'un paramètre. Les métadonnées (groupe, type, repère…) viennent du catalogue {@link SettingKey}, pas de
 * cette entité. La ligne existe dès la migration ; seule la valeur change.
 */
@Entity
@Table(name = "setting")
public class Setting {

    @Id
    private String key;

    @Column
    private String value;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected Setting() {}

    public SettingKey catalog() {
        return SettingKey.since(key).orElseThrow(() -> new IllegalStateException("Clé hors catalogue : " + key));
    }

    public String getKey() {
        return key;
    }

    /** Valeur enregistrée, ou {@code null} si le paramètre est vide. */
    public String getValue() {
        return value;
    }

    public UUID getUpdatedBy() {
        return updatedBy;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    /** Vide, ou encore un repère {@code […]} à la place d'une vraie valeur. */
    public boolean empty() {
        return value == null || value.isBlank() || isPlaceholder(value);
    }

    /** À renseigner : obligatoire et vide (R-09). Calculé, jamais stocké. */
    public boolean toComplete() {
        return catalog().required() && empty();
    }

    /** Remplace la valeur (déjà normalisée) ; renvoie {@code false} si elle était identique. */
    public boolean define(String newValue, UUID actor, Instant now) {
        if (java.util.Objects.equals(value, newValue)) {
            return false;
        }
        this.value = newValue;
        this.updatedBy = actor;
        this.updatedAt = now;
        return true;
    }

    static boolean isPlaceholder(String text) {
        var t = text.strip();
        return t.length() >= 2 && t.startsWith("[") && t.endsWith("]");
    }
}
