package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.content.api.ActionDirectory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** SPEC 015, T008 : lecture minimale des actions par le module rapports. */
class ActionDirectoryTests extends AuthIntegrationTest {

    @Autowired
    ActionDirectory directory;

    @Test
    void listsActionsWithTheirFrenchTitleAndSchoolYear() {
        var author = createUser("actions@cjd.test", "ADMIN", "ACTIVE");
        var id = UUID.randomUUID();
        jdbc.update(
                "insert into action (id, title_fr, school_year, draft_school_year, status, position, featured, version,"
                        + " updated_by, created_at) values (?, 'Cours du soir', 2026, 2026, 'DRAFT', 0, false, 0, ?,"
                        + " now())",
                id,
                author);
        assertThat(directory.all()).containsExactly(new ActionDirectory.ActionEntry(id, "Cours du soir", 2026));
        assertThat(directory.find(id)).isPresent();
        assertThat(directory.find(UUID.randomUUID())).isEmpty();
    }
}
