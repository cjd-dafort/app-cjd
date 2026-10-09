package mr.cjd.site.commun;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TexteBilingueTests {

    @Test
    void laLangueDemandeeEstRenvoyeeSansRepliSurLAutre() {
        var texte = new TexteBilingue("Bonjour", null);

        assertThat(texte.pour(Langue.FR)).isEqualTo("Bonjour");
        assertThat(texte.pour(Langue.AR)).isNull(); // jamais le texte français à la place
    }

    @Test
    void videEstVraiSeulementSiLesDeuxLanguesManquent() {
        assertThat(TexteBilingue.VIDE.vide()).isTrue();
        assertThat(new TexteBilingue(null, "مرحبا").vide()).isFalse();
        assertThat(new TexteBilingue("Bonjour", null).vide()).isFalse();
    }
}
