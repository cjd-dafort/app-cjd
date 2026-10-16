package mr.cjd.site.settings.domain;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/** Choisit le normaliseur selon le type du paramètre. Une saisie vide donne « vide » sans erreur. */
@Component
public class Normalizers {

    private final Map<SettingType, ValueNormalizer> byType = new EnumMap<>(SettingType.class);

    Normalizers(List<ValueNormalizer> normalizers) {
        normalizers.forEach(n -> byType.put(n.type(), n));
    }

    ValueNormalizer.Result normalize(SettingKey key, String raw) {
        // Le logo a sa propre route : même vide, il ne passe jamais par l'enregistrement par lot.
        if (key.type() == SettingType.IMAGE) {
            return ValueNormalizer.Result.refused("Le logo se téléverse depuis son propre bouton.");
        }
        if (raw == null || raw.isBlank()) {
            return ValueNormalizer.Result.valid(null);
        }
        var normalizer = byType.get(key.type());
        if (normalizer == null) {
            return ValueNormalizer.Result.refused("Ce type de champ n'est pas encore pris en charge.");
        }
        return normalizer.normalize(key, raw);
    }
}
