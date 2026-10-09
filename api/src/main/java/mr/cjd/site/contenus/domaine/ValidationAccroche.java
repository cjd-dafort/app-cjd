package mr.cjd.site.contenus.domaine;

import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.commun.ErreurApi.ErreurChamp;
import mr.cjd.site.commun.TexteBilingue;

/**
 * Règles de saisie et de publication de l'accroche (data-model.md « Règles de validation »). Ces règles protègent le
 * site même si l'écran est contourné : l'API est l'autorité.
 */
public final class ValidationAccroche {

    public static final String CARACTERES_INTERDITS = "Caractères non autorisés";
    public static final String A_RENSEIGNER = "À renseigner pour publier";
    public static final String MOT_ABSENT = "Doit apparaître tel quel dans le titre";

    private ValidationAccroche() {}

    /** Contenu nettoyé (NFC, espaces, vide → {@code null}) et erreurs de saisie par champ. */
    public record Normalisation(ContenuAccroche contenu, List<ErreurChamp> erreurs) {}

    /**
     * Nettoie la saisie et en vérifie les limites : titre 90, mot 90, introduction 220, boutons 24 caractères (points de
     * code), pas de caractère de contrôle ni de formatage bidirectionnel invisible. Utilisable à l'enregistrement
     * comme à la publication.
     */
    public static Normalisation normaliser(ContenuAccroche brut) {
        var erreurs = new ArrayList<ErreurChamp>();
        var textes = new java.util.EnumMap<ChampsAccroche, TexteBilingue>(ChampsAccroche.class);
        for (var champ : ChampsAccroche.values()) {
            var saisi = brut.texte(champ);
            textes.put(
                    champ,
                    new TexteBilingue(
                            nettoyer(champ, "fr", saisi.fr(), erreurs), nettoyer(champ, "ar", saisi.ar(), erreurs)));
        }
        var contenu = new ContenuAccroche(
                textes.get(ChampsAccroche.TITRE),
                textes.get(ChampsAccroche.MOT_VALEUR),
                textes.get(ChampsAccroche.INTRO),
                textes.get(ChampsAccroche.BOUTON1),
                textes.get(ChampsAccroche.BOUTON2),
                brut.photoId());
        verifierMotValeur("fr", contenu.titre().fr(), contenu.motValeur().fr(), erreurs);
        verifierMotValeur("ar", contenu.titre().ar(), contenu.motValeur().ar(), erreurs);
        return new Normalisation(contenu, List.copyOf(erreurs));
    }

    /**
     * Ce qui manque pour publier, côté textes : le titre, l'introduction et les deux libellés de boutons <b>français</b>.
     * Les champs arabes vides n'empêchent pas la publication (ils donnent un avertissement, FR-009).
     */
    public static List<ErreurChamp> pourPublication(ContenuAccroche contenu) {
        var erreurs = new ArrayList<ErreurChamp>();
        for (var champ :
                List.of(ChampsAccroche.TITRE, ChampsAccroche.INTRO, ChampsAccroche.BOUTON1, ChampsAccroche.BOUTON2)) {
            if (contenu.texte(champ).fr() == null) {
                erreurs.add(new ErreurChamp(champ.champ("fr"), A_RENSEIGNER));
            }
        }
        return erreurs;
    }

    /**
     * Le mot mis en valeur doit apparaître tel quel dans le titre de sa langue (FR-006, R-06) : après NFC (déjà fait par
     * la normalisation), casse et diacritiques respectés, comme sous-chaîne. Un mot vide n'est pas une erreur ; un mot
     * déjà en erreur (trop long, caractère interdit) n'en reçoit pas une seconde.
     */
    private static void verifierMotValeur(String langue, String titre, String mot, List<ErreurChamp> erreurs) {
        var champ = ChampsAccroche.MOT_VALEUR.champ(langue);
        if (mot == null || erreurs.stream().anyMatch(e -> e.champ().equals(champ))) {
            return;
        }
        if (titre == null || !titre.contains(mot)) {
            erreurs.add(new ErreurChamp(champ, MOT_ABSENT));
        }
    }

    private static String nettoyer(ChampsAccroche champ, String langue, String saisi, List<ErreurChamp> erreurs) {
        var resultat = NormaliseurSaisie.normaliser(saisi);
        if (resultat.interdit()) {
            erreurs.add(new ErreurChamp(champ.champ(langue), CARACTERES_INTERDITS));
            return null;
        }
        if (NormaliseurSaisie.longueur(resultat.valeur()) > champ.limite()) {
            erreurs.add(new ErreurChamp(champ.champ(langue), champ.limite() + " caractères au plus"));
        }
        return resultat.valeur();
    }
}
