package mr.cjd.site.content.web.dto;

import java.util.List;

/** L'action réglée et les titres français des actions qui ont perdu la une (SPEC 006.3). */
public record FeaturedResult(ActionAdmin action, List<String> unfeatured) {}
