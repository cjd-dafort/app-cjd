package mr.cjd.site.parametres.domaine;

import static mr.cjd.site.parametres.domaine.GroupeParametre.ASSOCIATION;
import static mr.cjd.site.parametres.domaine.GroupeParametre.CONTACT;
import static mr.cjd.site.parametres.domaine.GroupeParametre.DONS;
import static mr.cjd.site.parametres.domaine.GroupeParametre.RESEAUX;
import static mr.cjd.site.parametres.domaine.TypeParametre.DATE;
import static mr.cjd.site.parametres.domaine.TypeParametre.EMAIL;
import static mr.cjd.site.parametres.domaine.TypeParametre.IMAGE;
import static mr.cjd.site.parametres.domaine.TypeParametre.TELEPHONE;
import static mr.cjd.site.parametres.domaine.TypeParametre.TEXTE;
import static mr.cjd.site.parametres.domaine.TypeParametre.URL;

import java.util.Locale;
import java.util.Optional;
import mr.cjd.site.commun.Langue;

/**
 * Catalogue des 17 paramètres (data-model.md). Il est miroir des lignes insérées par {@code V002__parametres.sql} ;
 * {@code CatalogueTests} vérifie qu'ils restent identiques. Aucune valeur par défaut : un paramètre vide affiche son
 * repère (constitution, principe V).
 */
public enum CleParametre {
    DON_BANKILY(DONS, TELEPHONE, true, false, "[NUMÉRO BANKILY]", "Numéro Bankily", null, true),
    DON_MASRVI(DONS, TELEPHONE, true, false, "[NUMÉRO MASRVI]", "Numéro Masrvi", null, true),
    DON_BENEFICIAIRE(DONS, TEXTE, true, false, "[NOM DU BÉNÉFICIAIRE]", "Nom du bénéficiaire", null, true),
    TEL_PRINCIPAL(CONTACT, TELEPHONE, true, false, "[TÉLÉPHONE PRINCIPAL]", "Téléphone principal", null, true),
    TEL_SECONDAIRE(CONTACT, TELEPHONE, false, false, "", "Second téléphone", null, true),
    EMAIL_PUBLIC(CONTACT, EMAIL, true, true, "[E-MAIL PUBLIC]", "Adresse e-mail publique", null, true),
    SIEGE_FR(CONTACT, TEXTE, true, false, "[SIÈGE]", "Siège (français)", Langue.FR, true),
    SIEGE_AR(CONTACT, TEXTE, true, false, "[SIÈGE]", "Siège (arabe)", Langue.AR, true),
    NOM_FR(
            ASSOCIATION,
            TEXTE,
            true,
            false,
            "[NOM DE L'ASSOCIATION]",
            "Nom de l'association (français)",
            Langue.FR,
            true),
    NOM_AR(ASSOCIATION, TEXTE, true, false, "[NOM DE L'ASSOCIATION]", "Nom de l'association (arabe)", Langue.AR, true),
    RECEPISSE(ASSOCIATION, TEXTE, true, false, "[N° DE RÉCÉPISSÉ]", "Numéro de récépissé", null, true),
    DATE_CREATION(ASSOCIATION, DATE, true, false, "[DATE DE CRÉATION]", "Date de création", null, true),
    LOGO(ASSOCIATION, IMAGE, true, true, "[LOGO]", "Logo", null, true),
    FACEBOOK(RESEAUX, URL, true, false, "[LIEN FACEBOOK]", "Page Facebook", null, true),
    LINKEDIN(RESEAUX, URL, true, false, "[LIEN LINKEDIN]", "Page LinkedIn", null, true),
    YOUTUBE(RESEAUX, URL, false, false, "", "Chaîne YouTube", null, true),
    EMAIL_DESTINATAIRE_MESSAGES(
            RESEAUX,
            EMAIL,
            true,
            true,
            "[E-MAIL DES MESSAGES]",
            "Adresse de réception des messages du formulaire",
            null,
            false);

    private final GroupeParametre groupe;
    private final TypeParametre type;
    private final boolean obligatoire;
    private final boolean sensible;
    private final String repere;
    private final String libelle;
    private final Langue langue;
    private final boolean publique;

    CleParametre(
            GroupeParametre groupe,
            TypeParametre type,
            boolean obligatoire,
            boolean sensible,
            String repere,
            String libelle,
            Langue langue,
            boolean publique) {
        this.groupe = groupe;
        this.type = type;
        this.obligatoire = obligatoire;
        this.sensible = sensible;
        this.repere = repere;
        this.libelle = libelle;
        this.langue = langue;
        this.publique = publique;
    }

    /** Clé telle qu'elle est stockée et échangée avec l'API d'administration (ex. {@code don_bankily}). */
    public String cle() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** Nom dans la réponse publique : {@code siege_fr} et {@code siege_ar} deviennent {@code siege}. */
    public String clePublique() {
        return langue == null ? cle() : cle().substring(0, cle().length() - 3);
    }

    public GroupeParametre groupe() {
        return groupe;
    }

    public TypeParametre type() {
        return type;
    }

    public boolean obligatoire() {
        return obligatoire;
    }

    /** Sensible : le journal note que le champ a changé, sans les valeurs (FR-006). */
    public boolean sensible() {
        return sensible;
    }

    public String repere() {
        return repere;
    }

    public String libelle() {
        return libelle;
    }

    /** Langue d'un paramètre bilingue, ou {@code null} s'il est valable dans les deux langues. */
    public Langue langue() {
        return langue;
    }

    /** Exposé par l'API publique (FR-013). */
    public boolean publique() {
        return publique;
    }

    public static Optional<CleParametre> depuis(String cle) {
        if (cle == null) {
            return Optional.empty();
        }
        for (var valeur : values()) {
            if (valeur.cle().equals(cle)) {
                return Optional.of(valeur);
            }
        }
        return Optional.empty();
    }
}
