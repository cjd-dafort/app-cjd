package mr.cjd.site.auth.infra;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.auth.domain.LinkToSend;
import mr.cjd.site.auth.domain.TokenType;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

class AuthEmailSenderTests extends AuthIntegrationTest {

    private static final String TOKEN = "A".repeat(43);

    @Autowired
    private ApplicationEventPublisher events;

    @Autowired
    private TransactionTemplate transaction;

    @Test
    void loginEmailContainsLinkToBackofficePage() {
        var email = address();
        transaction.executeWithoutResult(
                s -> events.publishEvent(new LinkToSend(email, "Aïssata Diallo", TokenType.LOGIN, TOKEN)));

        var content = mailpit.content(mailpit.wait(email, 1).get(0));
        assertThat(content).contains("http://admin.test/admin/login/link/" + TOKEN);
        assertThat(content).contains("Aïssata Diallo").contains("15 minutes");
    }

    @Test
    void invitationStatesSevenDays() {
        var email = address();
        transaction.executeWithoutResult(
                s -> events.publishEvent(new LinkToSend(email, "Oumar", TokenType.INVITATION, TOKEN)));

        assertThat(mailpit.content(mailpit.wait(email, 1).get(0))).contains("7 jours");
    }

    @Test
    void nothingIsSentIfTransactionIsRolledBack() {
        var email = address();
        transaction.executeWithoutResult(s -> {
            events.publishEvent(new LinkToSend(email, "Oumar", TokenType.LOGIN, TOKEN));
            s.setRollbackOnly();
        });
        mailpit.verifyNone(email);
    }
}
