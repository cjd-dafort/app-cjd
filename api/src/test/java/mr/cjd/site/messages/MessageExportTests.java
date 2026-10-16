package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4.3 : export CSV du filtre courant, sans note interne, journalisé. */
class MessageExportTests extends MessageIntegrationTest {

    @Test
    void adminDownloadsTheFilteredMessagesWithoutTheInternalNote() {
        var now = Instant.now();
        insert("Mariem S.", "NEW", now);
        var handled = insert("Aïcha K.", "HANDLED", now.minusSeconds(60));
        jdbc.update("update message set internal_note = 'Note confidentielle' where id = ?", handled);
        var admin = openSession("ADMIN").browser();

        var all = admin.get("/api/admin/messages/export.csv");
        expected(all, HttpStatus.OK);
        assertThat(all.header("Content-Type")).startsWith("text/csv").containsIgnoringCase("utf-8");
        assertThat(all.header("Content-Disposition"))
                .contains("attachment")
                .contains("messages-")
                .contains(".csv");
        assertThat(all.body()).startsWith("﻿").contains("Mariem S.").contains("Aïcha K.");
        assertThat(all.body()).doesNotContain("Note confidentielle");

        var onlyHandled = admin.get("/api/admin/messages/export.csv?status=HANDLED");
        assertThat(onlyHandled.body()).contains("Aïcha K.").doesNotContain("Mariem S.");
        assertThat(new String(onlyHandled.body().getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8))
                .contains("\r\n");
    }

    @Test
    void exportIsLoggedWithTheNumberOfRows() {
        insert("Mariem S.", "NEW", Instant.now());
        var admin = openSession("ADMIN").browser();

        admin.get("/api/admin/messages/export.csv");

        var label = jdbc.queryForObject("select label from audit_log where action = 'messages.exported'", String.class);
        assertThat(label).contains("1 message").doesNotContain("Mariem");
    }
}
