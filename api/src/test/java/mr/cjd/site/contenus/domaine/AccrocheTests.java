package mr.cjd.site.contenus.domaine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.commun.StatutPublication;
import mr.cjd.site.commun.TexteBilingue;
import org.junit.jupiter.api.Test;

/** Les 5 lignes du tableau « États et transitions » de data-model.md. */
class AccrocheTests {

    private static final UUID AUTEUR = UUID.randomUUID();
    private static final Instant T1 = Instant.parse("2026-10-09T10:00:00Z");
    private static final Instant T2 = Instant.parse("2026-10-09T11:00:00Z");
    private static final Instant T3 = Instant.parse("2026-10-09T12:00:00Z");

    private static ContenuAccroche contenu(String titre) {
        return new ContenuAccroche(new TexteBilingue(titre, null), null, null, null, null, null);
    }

    @Test
    void ligne1RienDEnregistreNiDePublie() {
        var accroche = Accroche.vide();

        assertThat(accroche.getStatut()).isEqualTo(StatutPublication.BROUILLON);
        assertThat(accroche.estPublie()).isFalse();
        assertThat(accroche.aUnBrouillon()).isFalse();
        assertThat(accroche.versionDeTravail()).isEqualTo(ContenuAccroche.VIDE);
    }

    @Test
    void ligne2EnregistreMaisJamaisPublie() {
        var accroche = Accroche.vide();

        var change = accroche.enregistrerBrouillon(contenu("Titre"), AUTEUR, T1);

        assertThat(change).isTrue();
        assertThat(accroche.getStatut()).isEqualTo(StatutPublication.BROUILLON);
        assertThat(accroche.aUnBrouillon()).isTrue();
        assertThat(accroche.estPublie()).isFalse();
        assertThat(accroche.versionDeTravail()).isEqualTo(contenu("Titre"));
        assertThat(accroche.contenuPublie()).isEqualTo(ContenuAccroche.VIDE);
        assertThat(accroche.getModifiePar()).isEqualTo(AUTEUR);
        assertThat(accroche.getModifieLe()).isEqualTo(T1);
    }

    @Test
    void ligne3PublieSansRienChangerDepuis() {
        var accroche = Accroche.vide();
        accroche.enregistrerBrouillon(contenu("Titre"), AUTEUR, T1);

        accroche.publier(AUTEUR, T2);

        assertThat(accroche.getStatut()).isEqualTo(StatutPublication.PUBLIE);
        assertThat(accroche.aUnBrouillon()).isFalse();
        assertThat(accroche.estPublie()).isTrue();
        assertThat(accroche.contenuPublie()).isEqualTo(contenu("Titre"));
        assertThat(accroche.getPubliePar()).isEqualTo(AUTEUR);
        assertThat(accroche.getPublieLe()).isEqualTo(T2);
    }

    @Test
    void ligne4PubliePuisModifieEtEnregistre() {
        var accroche = Accroche.vide();
        accroche.enregistrerBrouillon(contenu("Titre"), AUTEUR, T1);
        accroche.publier(AUTEUR, T2);

        accroche.enregistrerBrouillon(contenu("Nouveau titre"), AUTEUR, T3);

        assertThat(accroche.getStatut()).isEqualTo(StatutPublication.PUBLIE_MODIFIE);
        assertThat(accroche.aUnBrouillon()).isTrue();
        assertThat(accroche.versionDeTravail()).isEqualTo(contenu("Nouveau titre"));
        assertThat(accroche.contenuPublie()).isEqualTo(contenu("Titre")); // le site garde l'ancienne version
        assertThat(accroche.getModifieLe()).isEqualTo(T3);
    }

    @Test
    void ligne5PublieModifieEtRemisALIdentique() {
        var accroche = Accroche.vide();
        accroche.enregistrerBrouillon(contenu("Titre"), AUTEUR, T1);
        accroche.publier(AUTEUR, T2);
        accroche.enregistrerBrouillon(contenu("Nouveau titre"), AUTEUR, T3);

        accroche.enregistrerBrouillon(contenu("Titre"), AUTEUR, T3);

        assertThat(accroche.getStatut()).isEqualTo(StatutPublication.PUBLIE);
        assertThat(accroche.aUnBrouillon()).isFalse();
        assertThat(accroche.versionDeTravail()).isEqualTo(contenu("Titre"));
    }

    @Test
    void enregistrerSansChangementNeToucheNiAuteurNiDate() {
        var accroche = Accroche.vide();
        accroche.enregistrerBrouillon(contenu("Titre"), AUTEUR, T1);

        var autre = UUID.randomUUID();
        var change = accroche.enregistrerBrouillon(contenu("Titre"), autre, T3);

        assertThat(change).isFalse();
        assertThat(accroche.getModifiePar()).isEqualTo(AUTEUR);
        assertThat(accroche.getModifieLe()).isEqualTo(T1);
    }

    @Test
    void toutVider_avantLaPremierePublication_supprimeLeBrouillon() {
        var accroche = Accroche.vide();
        accroche.enregistrerBrouillon(contenu("Titre"), AUTEUR, T1);

        accroche.enregistrerBrouillon(ContenuAccroche.VIDE, AUTEUR, T2);

        assertThat(accroche.aUnBrouillon()).isFalse();
        assertThat(accroche.getStatut()).isEqualTo(StatutPublication.BROUILLON);
    }

    @Test
    void publierSansBrouillonEstRefuse() {
        var accroche = Accroche.vide();

        assertThatThrownBy(() -> accroche.publier(AUTEUR, T1))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Aucune modification à publier");
    }
}
