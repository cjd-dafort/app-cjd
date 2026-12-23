package mr.cjd.site.content.web.dto;

import java.util.List;

/** Une page de l'historique d'une action : au plus 20 versions, et s'il en reste de plus anciennes. */
public record RevisionPage(List<RevisionView> items, boolean hasMore) {}
