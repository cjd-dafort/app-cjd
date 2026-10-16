package mr.cjd.site.settings.domain;

import static mr.cjd.site.settings.domain.SettingGroup.ASSOCIATION;
import static mr.cjd.site.settings.domain.SettingGroup.CONTACT;
import static mr.cjd.site.settings.domain.SettingGroup.DONATIONS;
import static mr.cjd.site.settings.domain.SettingGroup.SOCIAL;
import static mr.cjd.site.settings.domain.SettingType.DATE;
import static mr.cjd.site.settings.domain.SettingType.EMAIL;
import static mr.cjd.site.settings.domain.SettingType.IMAGE;
import static mr.cjd.site.settings.domain.SettingType.PHONE;
import static mr.cjd.site.settings.domain.SettingType.TEXT;
import static mr.cjd.site.settings.domain.SettingType.URL;

import java.util.Locale;
import java.util.Optional;
import mr.cjd.site.common.Language;

/**
 * Catalogue des 17 paramètres (data-model.md). Il est miroir des lignes insérées par {@code V002__Settings.sql} ;
 * {@code CatalogTests} vérifie qu'ils restent identiques. Aucune valeur par défaut : un paramètre vide affiche son
 * repère (constitution, principe V).
 */
public enum SettingKey {
    DONATION_BANKILY(DONATIONS, PHONE, true, false, "[NUMÉRO BANKILY]", "Numéro Bankily", null, true),
    DONATION_MASRVI(DONATIONS, PHONE, true, false, "[NUMÉRO MASRVI]", "Numéro Masrvi", null, true),
    DONATION_BENEFICIARY(DONATIONS, TEXT, true, false, "[NOM DU BÉNÉFICIAIRE]", "Nom du bénéficiaire", null, true),
    MAIN_PHONE(CONTACT, PHONE, true, false, "[TÉLÉPHONE PRINCIPAL]", "Téléphone principal", null, true),
    SECONDARY_PHONE(CONTACT, PHONE, false, false, "", "Second téléphone", null, true),
    EMAIL_PUBLIC(CONTACT, EMAIL, true, true, "[E-MAIL PUBLIC]", "Adresse e-mail publique", null, true),
    HEADQUARTERS_FR(CONTACT, TEXT, true, false, "[SIÈGE]", "Siège (français)", Language.FR, true),
    HEADQUARTERS_AR(CONTACT, TEXT, true, false, "[SIÈGE]", "Siège (arabe)", Language.AR, true),
    NAME_FR(
            ASSOCIATION,
            TEXT,
            true,
            false,
            "[NOM DE L'ASSOCIATION]",
            "Nom de l'association (français)",
            Language.FR,
            true),
    NAME_AR(
            ASSOCIATION,
            TEXT,
            true,
            false,
            "[NOM DE L'ASSOCIATION]",
            "Nom de l'association (arabe)",
            Language.AR,
            true),
    REGISTRATION_RECEIPT(ASSOCIATION, TEXT, true, false, "[N° DE RÉCÉPISSÉ]", "Numéro de récépissé", null, true),
    CREATION_DATE(ASSOCIATION, DATE, true, false, "[DATE DE CRÉATION]", "Date de création", null, true),
    LOGO(ASSOCIATION, IMAGE, true, true, "[LOGO]", "Logo", null, true),
    FACEBOOK(SOCIAL, URL, true, false, "[LIEN FACEBOOK]", "Page Facebook", null, true),
    LINKEDIN(SOCIAL, URL, true, false, "[LIEN LINKEDIN]", "Page LinkedIn", null, true),
    YOUTUBE(SOCIAL, URL, false, false, "", "Chaîne YouTube", null, true),
    MESSAGES_RECIPIENT_EMAIL(
            SOCIAL,
            EMAIL,
            true,
            true,
            "[E-MAIL DES MESSAGES]",
            "Adresse de réception des messages du formulaire",
            null,
            false);

    private final SettingGroup group;
    private final SettingType type;
    private final boolean required;
    private final boolean sensitive;
    private final String placeholder;
    private final String label;
    private final Language language;
    private final boolean exposed;

    SettingKey(
            SettingGroup group,
            SettingType type,
            boolean required,
            boolean sensitive,
            String placeholder,
            String label,
            Language language,
            boolean exposed) {
        this.group = group;
        this.type = type;
        this.required = required;
        this.sensitive = sensitive;
        this.placeholder = placeholder;
        this.label = label;
        this.language = language;
        this.exposed = exposed;
    }

    /** Clé telle qu'elle est stockée et échangée avec l'API d'administration (ex. {@code donation_bankily}). */
    public String key() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** Nom dans la réponse publique : {@code headquarters_fr} et {@code headquarters_ar} deviennent {@code headquarters}. */
    public String publicKey() {
        return language == null ? key() : key().substring(0, key().length() - 3);
    }

    public SettingGroup group() {
        return group;
    }

    public SettingType type() {
        return type;
    }

    public boolean required() {
        return required;
    }

    /** Sensible : le journal note que le champ a changé, sans les valeurs (FR-006). */
    public boolean sensitive() {
        return sensitive;
    }

    public String placeholder() {
        return placeholder;
    }

    public String label() {
        return label;
    }

    /** Langue d'un paramètre bilingue, ou {@code null} s'il est valable dans les deux langues. */
    public Language language() {
        return language;
    }

    /** Exposé par l'API publique (FR-013). */
    public boolean exposed() {
        return exposed;
    }

    public static Optional<SettingKey> since(String key) {
        if (key == null) {
            return Optional.empty();
        }
        for (var value : values()) {
            if (value.key().equals(key)) {
                return Optional.of(value);
            }
        }
        return Optional.empty();
    }
}
