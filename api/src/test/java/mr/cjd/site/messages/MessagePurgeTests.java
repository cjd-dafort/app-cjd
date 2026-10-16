package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;
import mr.cjd.site.messages.domain.MessageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** US5.3 : purge des messages traités depuis plus de 12 mois ; jamais un message non traité. */
class MessagePurgeTests extends MessageIntegrationTest {

    @Autowired
    private MessageService service;

    private Instant monthsAgo(int months) {
        return Instant.now()
                .atZone(ZoneId.of("Africa/Nouakchott"))
                .minusMonths(months)
                .toInstant();
    }

    @Test
    void handledMessagesOlderThanTwelveMonthsAreDeletedAndOthersKept() {
        var old = insert("Ancien traité", "HANDLED", monthsAgo(13));
        var recent = insert("Récent traité", "HANDLED", monthsAgo(11));
        var oldUnhandled = insert("Ancien non traité", "READ", monthsAgo(24));
        var oldNew = insert("Ancien nouveau", "NEW", monthsAgo(24));

        int deleted = service.purge();

        assertThat(deleted).isEqualTo(1);
        assertThat(exists(old)).isFalse();
        assertThat(exists(recent)).isTrue();
        assertThat(exists(oldUnhandled)).isTrue();
        assertThat(exists(oldNew)).isTrue();
        var logs = jdbc.queryForList("select label from audit_log where action = 'messages.purged'", String.class);
        assertThat(logs).hasSize(1);
        assertThat(logs.get(0)).contains("1 message").doesNotContain("Ancien");
        assertThat(jdbc.queryForObject("select user_id from audit_log where action = 'messages.purged'", UUID.class))
                .isNull();
    }

    @Test
    void undoingTheHandlingRestartsTheRetentionClock() {
        var id = insert("Ancien traité", "HANDLED", monthsAgo(14));
        var admin = openSession("ADMIN").browser();

        admin.patch("/api/admin/messages/" + id, "{\"handled\":false}");
        service.purge();
        assertThat(exists(id)).isTrue();

        admin.patch("/api/admin/messages/" + id, "{\"handled\":true}");
        service.purge();
        assertThat(exists(id)).isTrue(); // traité à l'instant : conservé 12 mois de plus
    }

    @Test
    void nothingToPurgeLeavesNoLogEntry() {
        insert("Récent", "HANDLED", monthsAgo(1));

        assertThat(service.purge()).isZero();

        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'messages.purged'", Integer.class))
                .isZero();
    }

    private boolean exists(UUID id) {
        return jdbc.queryForObject("select count(*) from message where id = ?", Integer.class, id) == 1;
    }
}
