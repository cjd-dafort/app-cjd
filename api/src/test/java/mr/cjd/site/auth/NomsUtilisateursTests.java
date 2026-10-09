package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.auth.api.NomsUtilisateurs;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class NomsUtilisateursTests extends AuthIntegrationTest {

    @Autowired
    private NomsUtilisateurs noms;

    @Test
    void renvoieLeNomDesIdentifiantsConnusEtOubliesLesInconnus() {
        var id = creerUtilisateur(adresse(), "EDITEUR", "ACTIF");
        var inconnu = UUID.randomUUID();

        var resultat = noms.noms(List.of(id, inconnu));

        assertThat(resultat).containsOnlyKeys(id);
        assertThat(resultat.get(id)).isEqualTo("Membre de test");
    }

    @Test
    void uneListeVideDonneUneCarteVide() {
        assertThat(noms.noms(Set.of())).isEmpty();
    }
}
