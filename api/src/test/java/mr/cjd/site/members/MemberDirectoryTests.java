package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import mr.cjd.site.members.api.MemberDirectory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** SPEC 014, T044 : lecture d'un membre pour la SPEC 021, sans donnée de contact. */
class MemberDirectoryTests extends MembersIntegrationTest {

    @Autowired
    MemberDirectory directory;

    @Test
    void findsNameAndActivityOnly() {
        var treasurer = openSession("TREASURER").browser();
        var id = member(treasurer, "Annuaire");
        var found = directory.find(id).orElseThrow();
        assertThat(found.name()).isEqualTo("Annuaire");
        assertThat(found.active()).isTrue();
        assertThat(MemberDirectory.MemberSummary.class.getRecordComponents()).hasSize(3);
        assertThat(directory.find(UUID.randomUUID())).isEmpty();
    }
}
