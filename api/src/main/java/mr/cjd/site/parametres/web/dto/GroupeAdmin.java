package mr.cjd.site.parametres.web.dto;

import java.util.List;
import mr.cjd.site.parametres.domaine.GroupeParametre;

public record GroupeAdmin(GroupeParametre groupe, List<ParametreAdmin> parametres) {}
