package mr.cjd.site.messages.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.messages.infra.MessageCsvWriter;
import org.junit.jupiter.api.Test;

/** R-08 : BOM, « ; », CRLF, citation, injection de formule neutralisée, sans note interne. */
class MessageCsvTests {

    private static MessageRow row(String name, String contact, String text) {
        return new MessageRow(
                UUID.randomUUID(),
                name,
                contact,
                contact.contains("@") ? ContactType.EMAIL : ContactType.PHONE,
                Profile.DONOR,
                text,
                Language.AR,
                MessageStatus.NEW,
                Instant.parse("2026-10-12T10:24:00Z"),
                null,
                CopyStatus.SENT);
    }

    private static String csv(MessageRow... rows) {
        return new String(MessageCsvWriter.write(List.of(rows)), StandardCharsets.UTF_8);
    }

    @Test
    void startsWithBomAndHeaderUsingSemicolonAndCrlf() {
        var bytes = MessageCsvWriter.write(List.of());

        assertThat(bytes).startsWith((byte) 0xEF, (byte) 0xBB, (byte) 0xBF);
        var text = new String(bytes, 3, bytes.length - 3, StandardCharsets.UTF_8);
        assertThat(text)
                .isEqualTo(
                        "Reçu le;Nom;Profil;Contact;Type de contact;Langue;Statut;Traité le;Copie e-mail;Message\r\n");
    }

    @Test
    void accentsAndArabicSurviveAndDatesUseClubTime() {
        var text = csv(row("Aïcha", "a@b.test", "مرحبا بكم في النادي"));

        assertThat(text).contains("Aïcha").contains("مرحبا بكم في النادي").contains("2026-10-12 10:24");
    }

    @Test
    void cellsWithSeparatorsQuotesOrLineBreaksAreQuoted() {
        var text = csv(row("Mariem", "a@b.test", "Bonjour; \"ça va\"\nmerci"));

        assertThat(text).contains("\"Bonjour; \"\"ça va\"\"\nmerci\"");
    }

    @Test
    void formulaStartsAreNeutralizedButPhoneNumbersAreNot() {
        var text = csv(row("=1+1", "+22212345678", "@SUM(A1)"));

        assertThat(text).contains(";'=1+1;").contains(";+22212345678;").contains(";'@SUM(A1)");
    }
}
