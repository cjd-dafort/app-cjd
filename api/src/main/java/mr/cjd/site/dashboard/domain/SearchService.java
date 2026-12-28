package mr.cjd.site.dashboard.domain;

import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.common.SearchFold;
import mr.cjd.site.content.api.ActionDirectory;
import mr.cjd.site.content.api.NewsApi;
import mr.cjd.site.members.api.MemberDirectory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Recherche globale du tableau de bord (SPEC 030, FR-006) : actions et actualités pour les rôles éditoriaux, membres
 * pour les rôles financiers. Une source interdite au rôle n'est pas lue.
 */
@Service
public class SearchService {

    static final int SHOWN = 6;
    static final int QUERY_MAX = 100;

    public enum Type {
        ACTION,
        NEWS,
        MEMBER
    }

    public record Result(Type type, UUID id, String title, String subtitle) {}

    /** {@code total} : nombre trouvé, avant la limite de six. */
    public record Results(List<Result> results, int total) {}

    private final ActionDirectory actions;
    private final NewsApi news;
    private final MemberDirectory members;

    SearchService(ActionDirectory actions, NewsApi news, MemberDirectory members) {
        this.actions = actions;
        this.news = news;
        this.members = members;
    }

    @Transactional(readOnly = true)
    public Results search(Viewer viewer, String query) {
        var words = query == null || query.length() > QUERY_MAX
                ? List.<String>of()
                : SearchFold.words(query.replaceAll("\\p{Cntrl}", " "));
        if (words.isEmpty()) {
            throw new ApiError(
                    HttpStatus.BAD_REQUEST,
                    "Recherche invalide",
                    "La recherche fait de 1 à " + QUERY_MAX + " caractères.");
        }
        var finance = viewer.admin() || viewer.treasurer();
        var found = Stream.of(
                        viewer.editorial() ? actionResults() : Stream.<Result>empty(),
                        viewer.editorial() ? newsResults() : Stream.<Result>empty(),
                        finance ? memberResults() : Stream.<Result>empty())
                .flatMap(results -> results)
                .filter(result -> matches(result, words))
                .toList();
        return new Results(found.stream().limit(SHOWN).toList(), found.size());
    }

    private Stream<Result> actionResults() {
        return actions.all().stream()
                .map(a -> new Result(
                        Type.ACTION,
                        a.id(),
                        a.title(),
                        a.schoolYear() == null ? "Action" : "Action · " + a.schoolYear() + "-" + (a.schoolYear() + 1)));
    }

    private Stream<Result> newsResults() {
        return news.titles().stream().map(n -> new Result(Type.NEWS, n.id(), n.title(), "Actualité"));
    }

    private Stream<Result> memberResults() {
        return members.identified().stream().map(m -> {
            var number = MemberNumbers.format(m.memberNumber());
            return new Result(Type.MEMBER, m.id(), m.name(), number == null ? "Membre" : "Membre · " + number);
        });
    }

    /** Tous les mots, dans le titre ou le sous-titre (« CJD-0014 »), sans accents ni majuscules. */
    private static boolean matches(Result result, List<String> words) {
        var text = SearchFold.fold(result.title() + " " + result.subtitle());
        return words.stream().allMatch(text::contains);
    }
}
