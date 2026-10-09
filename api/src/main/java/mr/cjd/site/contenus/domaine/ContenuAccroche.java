package mr.cjd.site.contenus.domaine;

import java.util.UUID;
import mr.cjd.site.commun.TexteBilingue;

/**
 * Contenu de l'accroche : instantané complet de la version de travail (colonne {@code brouillon jsonb}) ou reflet de la
 * version publiée. Une clé absente du JSON, ou {@code null}, est un champ vide (data-model.md).
 */
public record ContenuAccroche(
        TexteBilingue titre,
        TexteBilingue motValeur,
        TexteBilingue intro,
        TexteBilingue bouton1,
        TexteBilingue bouton2,
        UUID photoId) {

    public static final ContenuAccroche VIDE = new ContenuAccroche(null, null, null, null, null, null);

    public ContenuAccroche {
        titre = titre == null ? TexteBilingue.VIDE : titre;
        motValeur = motValeur == null ? TexteBilingue.VIDE : motValeur;
        intro = intro == null ? TexteBilingue.VIDE : intro;
        bouton1 = bouton1 == null ? TexteBilingue.VIDE : bouton1;
        bouton2 = bouton2 == null ? TexteBilingue.VIDE : bouton2;
    }

    /** Vrai si rien n'est renseigné : ni texte, ni photo. */
    public boolean vide() {
        return titre.vide() && motValeur.vide() && intro.vide() && bouton1.vide() && bouton2.vide() && photoId == null;
    }

    /** Complétude de l'arabe : {@code remplis} champs arabes renseignés sur {@code total} champs français renseignés. */
    public record Completude(int remplis, int total) {}

    /** Champs dont le français est renseigné mais l'arabe vide (avertissement de publication, FR-009). */
    public java.util.List<ChampsAccroche> champsArVides() {
        var vides = new java.util.ArrayList<ChampsAccroche>();
        for (var champ : ChampsAccroche.values()) {
            var texte = texte(champ);
            if (texte.fr() != null && texte.ar() == null) {
                vides.add(champ);
            }
        }
        return vides;
    }

    /** « 3 / 4 champs » : les champs arabes renseignés parmi ceux dont le français l'est (data-model.md). */
    public Completude completudeAr() {
        int total = 0;
        int remplis = 0;
        for (var champ : ChampsAccroche.values()) {
            var texte = texte(champ);
            if (texte.fr() != null) {
                total++;
                if (texte.ar() != null) {
                    remplis++;
                }
            }
        }
        return new Completude(remplis, total);
    }

    /** Le texte bilingue d'un champ du catalogue {@link ChampsAccroche}. */
    public TexteBilingue texte(ChampsAccroche champ) {
        return switch (champ) {
            case TITRE -> titre;
            case MOT_VALEUR -> motValeur;
            case INTRO -> intro;
            case BOUTON1 -> bouton1;
            case BOUTON2 -> bouton2;
        };
    }
}
