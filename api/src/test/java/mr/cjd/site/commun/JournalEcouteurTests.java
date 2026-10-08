package mr.cjd.site.commun;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

class JournalEcouteurTests extends AuthIntegrationTest {

    @Autowired
    private ApplicationEventPublisher evenements;

    @Autowired
    private TransactionTemplate transaction;

    private ActiviteEffectuee activite() {
        return new ActiviteEffectuee(null, "TEST", "UTILISATEUR", "42", "Action de test", Instant.now());
    }

    @Test
    void uneActiviteValideeEstEnregistreeDansLeJournal() {
        transaction.executeWithoutResult(statut -> evenements.publishEvent(activite()));
        assertThat(jdbc.queryForObject("select count(*) from journal where action = 'TEST'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void uneTransactionAnnuleeNeLaisseAucuneLigne() {
        transaction.executeWithoutResult(statut -> {
            evenements.publishEvent(activite());
            statut.setRollbackOnly();
        });
        assertThat(jdbc.queryForObject("select count(*) from journal", Integer.class))
                .isZero();
    }
}
