package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import jakarta.mail.MessagingException;
import java.util.UUID;
import mr.cjd.site.messages.domain.MessageCopyService;
import mr.cjd.site.messages.infra.MessageMailer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** US3.3 : un serveur d'e-mail en panne ne fait jamais perdre le message ; un essai puis trois relances, puis « échec ». */
class MessageCopyRetryTests extends MessageIntegrationTest {

    @MockitoBean
    private MessageMailer mailer;

    @Autowired
    private MessageCopyService copies;

    @BeforeEach
    void failingMailServer() throws Exception {
        reset(mailer);
        doThrow(new MessagingException("serveur indisponible")).when(mailer).send(any(), any(), any());
    }

    private int attempts() {
        return jdbc.queryForObject("select copy_attempts from message", Integer.class);
    }

    private String status() {
        return jdbc.queryForObject("select copy_status from message", String.class);
    }

    private void awaitAttempts(int expected) throws InterruptedException {
        var limit = System.nanoTime() + 10_000_000_000L;
        while (attempts() < expected && System.nanoTime() < limit) {
            Thread.sleep(100);
        }
        assertThat(attempts()).isEqualTo(expected);
    }

    @Test
    void messageSurvivesFailuresAndCopyBecomesFailedAfterFourAttempts() throws Exception {
        recipient(RECIPIENT);

        expected(browser().post("/api/public/messages", validSubmission()), HttpStatus.CREATED);

        var id = jdbc.queryForObject("select id from message", UUID.class);
        assertThat(count()).isEqualTo(1);
        awaitAttempts(1); // le premier essai part tout de suite, en tâche de fond
        assertThat(status()).isEqualTo("PENDING");
        // La relance n'est pas due : un essai prématuré est sans effet.
        copies.attempt(id);
        assertThat(attempts()).isEqualTo(1);

        for (int attempt = 2; attempt <= 4; attempt++) {
            jdbc.update("update message set copy_next_attempt_at = now() - interval '1 second'");
            copies.attemptDue();
            assertThat(attempts()).isEqualTo(attempt);
        }

        assertThat(status()).isEqualTo("FAILED");
        assertThat(jdbc.queryForObject("select copy_next_attempt_at is null from message", Boolean.class))
                .isTrue();
        assertThat(count()).isEqualTo(1);
        verify(mailer, times(4)).send(any(), eq(RECIPIENT), any());
        // Plus aucune relance une fois en échec.
        copies.attemptDue();
        verify(mailer, times(4)).send(any(), eq(RECIPIENT), any());
    }

    @Test
    void retryDelaysGrowFromOneToFiveToFifteenMinutes() throws Exception {
        recipient(RECIPIENT);
        expected(browser().post("/api/public/messages", validSubmission()), HttpStatus.CREATED);
        awaitAttempts(1);

        var delays = new long[3];
        for (int i = 0; i < 3; i++) {
            delays[i] = jdbc.queryForObject(
                    "select extract(epoch from (copy_next_attempt_at - now()))::bigint from message", Long.class);
            jdbc.update("update message set copy_next_attempt_at = now() - interval '1 second'");
            copies.attemptDue();
        }

        assertThat(delays[0]).isBetween(50L, 60L);
        assertThat(delays[1]).isBetween(290L, 300L);
        assertThat(delays[2]).isBetween(890L, 900L);
    }
}
