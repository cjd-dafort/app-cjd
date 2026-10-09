package mr.cjd.site.parametres.web.dto;

import java.util.List;

public record ResultatEnregistrement(
        List<ParametreAdmin> parametres, int champsACompleter, List<AvertissementDto> avertissements) {

    public record AvertissementDto(String champ, String message) {}
}
