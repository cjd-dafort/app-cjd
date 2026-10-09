package mr.cjd.site.contenus.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import mr.cjd.site.commun.ErreurApi.ErreurChamp;
import mr.cjd.site.commun.TexteBilingue;
import org.junit.jupiter.api.Test;

class ValidationAccrocheTests {

    private static ContenuAccroche contenu(
            TexteBilingue titre, TexteBilingue intro, TexteBilingue bouton1, TexteBilingue bouton2) {
        return new ContenuAccroche(titre, null, intro, bouton1, bouton2, null);
    }

    private static TexteBilingue t(String fr, String ar) {
        return new TexteBilingue(fr, ar);
    }

    @Test
    void lesLimitesSontCellesDeLaSpec() {
        assertThat(ChampsAccroche.TITRE.limite()).isEqualTo(90);
        assertThat(ChampsAccroche.MOT_VALEUR.limite()).isEqualTo(90);
        assertThat(ChampsAccroche.INTRO.limite()).isEqualTo(220);
        assertThat(ChampsAccroche.BOUTON1.limite()).isEqualTo(24);
        assertThat(ChampsAccroche.BOUTON2.limite()).isEqualTo(24);
    }

    @Test
    void uneSaisieDansLesLimitesNeDonneAucuneErreur() {
        var resultat = ValidationAccroche.normaliser(contenu(
                t("t".repeat(90), "ت".repeat(90)),
                t("i".repeat(220), "ا".repeat(220)),
                t("b".repeat(24), null),
                t(null, "ب".repeat(24))));

        assertThat(resultat.erreurs()).isEmpty();
    }

    @Test
    void chaqueDepassementDonneUneErreurSurSonChamp() {
        var resultat = ValidationAccroche.normaliser(contenu(
                t("t".repeat(91), "ت"), t("i", "ا".repeat(221)), t("b".repeat(25), null), t(null, "ب".repeat(25))));

        assertThat(resultat.erreurs())
                .containsExactly(
                        new ErreurChamp("titre.fr", "90 caractères au plus"),
                        new ErreurChamp("intro.ar", "220 caractères au plus"),
                        new ErreurChamp("bouton1.fr", "24 caractères au plus"),
                        new ErreurChamp("bouton2.ar", "24 caractères au plus"));
    }

    @Test
    void laLongueurSeCompteApresNettoyage() {
        // 90 caractères utiles entourés d'espaces et de retours à la ligne : accepté
        var resultat = ValidationAccroche.normaliser(contenu(t("  " + "t".repeat(90) + " \n", null), null, null, null));

        assertThat(resultat.erreurs()).isEmpty();
        assertThat(resultat.contenu().titre().fr()).hasSize(90);
    }

    @Test
    void lesCaracteresInterditsDonnentUneErreurEtLeChampEstVide() {
        var resultat = ValidationAccroche.normaliser(contenu(t("Titre‮", "Texte\u0000"), null, null, null));

        assertThat(resultat.erreurs())
                .containsExactly(
                        new ErreurChamp("titre.fr", "Caractères non autorisés"),
                        new ErreurChamp("titre.ar", "Caractères non autorisés"));
        assertThat(resultat.contenu().titre()).isEqualTo(TexteBilingue.VIDE);
    }

    @Test
    void leMotDoitFigurerTelQuelDansLeTitreDeSaLangue() {
        var absent = ValidationAccroche.normaliser(new ContenuAccroche(
                t("Aidons à réussir", "لنساعد على النجاح"), t("inconnu", "كلمة"), null, null, null, null));
        var present = ValidationAccroche.normaliser(new ContenuAccroche(
                t("Aidons à réussir", "لنساعد على النجاح"), t("réussir", "النجاح"), null, null, null, null));
        var sansMot =
                ValidationAccroche.normaliser(new ContenuAccroche(t("Titre", null), null, null, null, null, null));

        assertThat(absent.erreurs())
                .containsExactly(
                        new ErreurChamp("motValeur.fr", "Doit apparaître tel quel dans le titre"),
                        new ErreurChamp("motValeur.ar", "Doit apparaître tel quel dans le titre"));
        assertThat(present.erreurs()).isEmpty();
        assertThat(sansMot.erreurs()).isEmpty();
    }

    @Test
    void laPremiereOccurrenceSuffitEtLaCasseCompte() {
        var plusieurs = ValidationAccroche.normaliser(
                new ContenuAccroche(t("réussir et réussir encore", null), t("réussir", null), null, null, null, null));
        var casse = ValidationAccroche.normaliser(
                new ContenuAccroche(t("Aidons à réussir", null), t("RÉUSSIR", null), null, null, null, null));

        assertThat(plusieurs.erreurs()).isEmpty();
        assertThat(casse.erreurs())
                .containsExactly(new ErreurChamp("motValeur.fr", "Doit apparaître tel quel dans le titre"));
    }

    @Test
    void laPhotoEstConserveeTelle() {
        var photo = UUID.randomUUID();
        var resultat =
                ValidationAccroche.normaliser(new ContenuAccroche(t("Titre", null), null, null, null, null, photo));

        assertThat(resultat.contenu().photoId()).isEqualTo(photo);
    }

    @Test
    void laPublicationExigeLesQuatreChampsFrancais() {
        var vide = ValidationAccroche.pourPublication(ContenuAccroche.VIDE);
        var complet =
                ValidationAccroche.pourPublication(contenu(t("T", null), t("I", null), t("B1", null), t("B2", null)));

        assertThat(vide)
                .containsExactly(
                        new ErreurChamp("titre.fr", "À renseigner pour publier"),
                        new ErreurChamp("intro.fr", "À renseigner pour publier"),
                        new ErreurChamp("bouton1.fr", "À renseigner pour publier"),
                        new ErreurChamp("bouton2.fr", "À renseigner pour publier"));
        assertThat(complet).isEmpty();
    }

    @Test
    void lArabeVideNEmpechePasLaPublication() {
        var erreurs =
                ValidationAccroche.pourPublication(contenu(t("T", null), t("I", null), t("B1", null), t("B2", null)));

        assertThat(erreurs).isEmpty();
    }

    @Test
    void lesChampsArabesVidesEtLaCompletudeSuiventLeFrancais() {
        var contenu = new ContenuAccroche(
                t("Titre", "عنوان"), t("réussir", null), t("Intro", null), t("Don", "تبرع"), t(null, "زر"), null);

        assertThat(contenu.champsArVides()).containsExactly(ChampsAccroche.MOT_VALEUR, ChampsAccroche.INTRO);
        // 4 champs français renseignés (titre, mot, intro, bouton 1) ; 2 d'entre eux ont leur version arabe
        assertThat(contenu.completudeAr()).isEqualTo(new ContenuAccroche.Completude(2, 4));
    }
}
