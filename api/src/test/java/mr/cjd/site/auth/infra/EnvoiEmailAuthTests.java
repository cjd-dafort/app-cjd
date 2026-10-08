package mr.cjd.site.auth.infra;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.auth.domaine.LienAEnvoyer;
import mr.cjd.site.auth.domaine.TypeJeton;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

class EnvoiEmailAuthTests extends AuthIntegrationTest {

    private static final String JETON = "A".repeat(43);

    @Autowired
    private ApplicationEventPublisher evenements;

    @Autowired
    private TransactionTemplate transaction;

    @Test
    void lEmailDeConnexionContientUnLienVersLaPageDuBackoffice() {
        var email = adresse();
        transaction.executeWithoutResult(
                s -> evenements.publishEvent(new LienAEnvoyer(email, "Aïssata Diallo", TypeJeton.CONNEXION, JETON)));

        var contenu = mailpit.contenu(mailpit.attendre(email, 1).get(0));
        assertThat(contenu).contains("http://admin.test/admin/connexion/lien/" + JETON);
        assertThat(contenu).contains("Aïssata Diallo").contains("15 minutes");
    }

    @Test
    void lInvitationIndiqueSeptJours() {
        var email = adresse();
        transaction.executeWithoutResult(
                s -> evenements.publishEvent(new LienAEnvoyer(email, "Oumar", TypeJeton.INVITATION, JETON)));

        assertThat(mailpit.contenu(mailpit.attendre(email, 1).get(0))).contains("7 jours");
    }

    @Test
    void rienNEstEnvoyeSiLaTransactionEstAnnulee() {
        var email = adresse();
        transaction.executeWithoutResult(s -> {
            evenements.publishEvent(new LienAEnvoyer(email, "Oumar", TypeJeton.CONNEXION, JETON));
            s.setRollbackOnly();
        });
        mailpit.verifierAucun(email);
    }
}
