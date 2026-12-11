package mr.cjd.site.content.infra;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.content.api.ActionDirectory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Implémentation de {@link ActionDirectory} en lecture SQL. */
@Component
class ActionDirectoryQueries implements ActionDirectory {

    private static final String SELECT =
            "SELECT id, COALESCE(NULLIF(btrim(title_fr), ''), 'Action sans titre') AS title,"
                    + " school_year FROM action";

    private final JdbcClient jdbc;

    ActionDirectoryQueries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<ActionEntry> all() {
        return jdbc.sql(SELECT + " ORDER BY school_year DESC NULLS LAST, action_date DESC NULLS LAST, title")
                .query(ActionDirectoryQueries::entry)
                .list();
    }

    @Override
    public Optional<ActionEntry> find(UUID id) {
        return jdbc.sql(SELECT + " WHERE id = :id")
                .param("id", id)
                .query(ActionDirectoryQueries::entry)
                .optional();
    }

    private static ActionEntry entry(ResultSet rs, int n) throws SQLException {
        return new ActionEntry(
                rs.getObject("id", UUID.class), rs.getString("title"), (Integer) rs.getObject("school_year"));
    }
}
