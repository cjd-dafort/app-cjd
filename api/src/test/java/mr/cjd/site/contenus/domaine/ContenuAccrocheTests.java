package mr.cjd.site.contenus.domaine;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import mr.cjd.site.commun.TexteBilingue;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class ContenuAccrocheTests {

    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void unAllerRetourJsonConserveLeContenu() throws Exception {
        var photo = UUID.randomUUID();
        var contenu = new ContenuAccroche(
                new TexteBilingue("Aidons chaque élève", "لنساعد"),
                new TexteBilingue("réussir", null),
                TexteBilingue.VIDE,
                new TexteBilingue("Faire un don", "تبرّع"),
                null,
                photo);

        var relu = json.readValue(json.writeValueAsString(contenu), ContenuAccroche.class);

        assertThat(relu).isEqualTo(contenu);
    }

    @Test
    void uneCleAbsenteOuNulleEstUnChampVide() throws Exception {
        var relu = json.readValue("{\"titre\":{\"fr\":\"Titre\"},\"intro\":null}", ContenuAccroche.class);

        assertThat(relu.titre()).isEqualTo(new TexteBilingue("Titre", null));
        assertThat(relu.intro()).isEqualTo(TexteBilingue.VIDE);
        assertThat(relu.bouton1()).isEqualTo(TexteBilingue.VIDE);
        assertThat(relu.photoId()).isNull();
    }

    @Test
    void videSeulementSiRienNEstRenseigne() {
        assertThat(ContenuAccroche.VIDE.vide()).isTrue();
        assertThat(new ContenuAccroche(null, null, null, null, null, UUID.randomUUID()).vide())
                .isFalse();
        assertThat(new ContenuAccroche(new TexteBilingue(null, "x"), null, null, null, null, null).vide())
                .isFalse();
    }

    @Test
    void texteRenvoieLeBonChamp() {
        var contenu = new ContenuAccroche(
                new TexteBilingue("t", null),
                new TexteBilingue("m", null),
                new TexteBilingue("i", null),
                new TexteBilingue("b1", null),
                new TexteBilingue("b2", null),
                null);

        for (var champ : ChampsAccroche.values()) {
            assertThat(contenu.texte(champ).fr()).isNotNull();
        }
        assertThat(contenu.texte(ChampsAccroche.BOUTON2).fr()).isEqualTo("b2");
    }
}
