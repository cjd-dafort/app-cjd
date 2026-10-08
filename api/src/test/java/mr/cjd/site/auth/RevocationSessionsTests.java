package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.infra.RevocationSessions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.session.FindByIndexNameSessionRepository;

class RevocationSessionsTests extends AuthIntegrationTest {

    @Autowired
    private RevocationSessions revocation;

    @Autowired
    private FindByIndexNameSessionRepository<?> sessions;

    @Test
    void revoquerToutesFermeToutesLesSessionsDeLUtilisateur() {
        var email = adresse();
        var id = creerUtilisateur(email, "EDITEUR", "ACTIF");
        var telephone = navigateur();
        var ordinateur = navigateur();
        connecter(telephone, email);
        connecter(ordinateur, email);
        assertThat(sessions.findByPrincipalName(id.toString())).hasSize(2);

        revocation.revoquerToutes(id);

        assertThat(telephone.get("/api/auth/moi").statut()).isEqualTo(401);
        assertThat(ordinateur.get("/api/auth/moi").statut()).isEqualTo(401);
    }

    @Test
    void revoquerSautLaSessionCouranteLaisseCelleCiOuverte() {
        var email = adresse();
        var id = creerUtilisateur(email, "EDITEUR", "ACTIF");
        var telephone = navigateur();
        var ordinateur = navigateur();
        connecter(telephone, email);
        connecter(ordinateur, email);

        var conservee =
                sessions.findByPrincipalName(id.toString()).keySet().iterator().next();
        revocation.revoquerSauf(id, conservee);

        var ouvertes = (telephone.get("/api/auth/moi").statut() == 200 ? 1 : 0)
                + (ordinateur.get("/api/auth/moi").statut() == 200 ? 1 : 0);
        assertThat(ouvertes).isEqualTo(1);
        assertThat(sessions.findByPrincipalName(id.toString())).containsOnlyKeys(conservee);
    }
}
