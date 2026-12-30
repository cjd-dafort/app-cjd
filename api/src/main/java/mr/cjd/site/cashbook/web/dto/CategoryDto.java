package mr.cjd.site.cashbook.web.dto;

import java.util.UUID;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.cashbook.domain.CategoryDirection;
import mr.cjd.site.cashbook.domain.CategoryService;

public record CategoryDto(
        UUID id,
        String nameFr,
        String nameAr,
        CategoryDirection direction,
        boolean active,
        boolean selectable,
        boolean used,
        /** Catégorie « Don » : ses recettes proposent le choix du donateur (SPEC 013.4). */
        boolean donation) {

    public static CategoryDto of(CategoryService.CategoryView view) {
        var c = view.category();
        return new CategoryDto(
                c.getId(),
                c.getNameFr(),
                c.getNameAr(),
                c.getDirection(),
                c.isActive(),
                c.selectable(),
                view.used(),
                CashFigures.DONATION_CATEGORY.equals(c.getId()));
    }
}
