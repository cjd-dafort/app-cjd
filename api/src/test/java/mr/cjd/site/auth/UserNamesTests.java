package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.auth.api.UserNames;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class UserNamesTests extends AuthIntegrationTest {

    @Autowired
    private UserNames names;

    @Test
    void returnsNamesOfKnownIdsAndOmitsUnknownOnes() {
        var id = createUser(address(), "EDITOR", "ACTIVE");
        var unknown = UUID.randomUUID();

        var result = names.names(List.of(id, unknown));

        assertThat(result).containsOnlyKeys(id);
        assertThat(result.get(id)).isEqualTo("Membre de test");
    }

    @Test
    void emptyListGivesEmptyMap() {
        assertThat(names.names(Set.of())).isEmpty();
    }
}
