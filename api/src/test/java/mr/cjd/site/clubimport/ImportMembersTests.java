package mr.cjd.site.clubimport;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** SPEC 038, US1-1 : registre repris. */
class ImportMembersTests extends LoadedImportTest {

    @Test
    @DisplayName("US1-1 : chaque membre garde son numéro, sa date d'adhésion et son téléphone, en « Membre actif »")
    void membersKeepTheirNumbers() {
        assertThat(jdbc.queryForList(
                        "select member_number || '|' || name || '|' || coalesce(phone, '-') || '|' || joined_on || '|'"
                                + " || category || '|' || status || '|' || preferred_language || '|' || phone_pending"
                                + " from member order by member_number",
                        String.class))
                .containsExactly(
                        "1|Fictif Premier|22000001|2025-07-10|ACTIVE_MEMBER|ACTIVE|FR|false",
                        "2|Fictif Deuxième|33000002|2026-01-15|ACTIVE_MEMBER|ACTIVE|FR|false",
                        "7|Fictif Septième|-|2026-03-01|ACTIVE_MEMBER|ACTIVE|FR|true");
    }

    @Test
    @DisplayName("FR-003 : le prochain numéro suit le plus grand numéro repris")
    void nextNumberFollowsTheHighest() {
        assertThat(jdbc.queryForObject("select nextval('member_number_seq')", Long.class))
                .isGreaterThanOrEqualTo(8);
    }

    @Test
    @DisplayName("Une seule ligne au journal d'activité, sans nom ni montant")
    void oneActivityLine() {
        assertThat(jdbc.queryForList("select action || '|' || label from audit_log where action <> 'x'", String.class))
                .filteredOn(line -> !line.startsWith("LOGIN"))
                .containsExactly("club.data.imported|Données du club reprises : 3 membres, 17 opérations");
    }
}
