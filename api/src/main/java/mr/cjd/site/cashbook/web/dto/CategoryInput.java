package mr.cjd.site.cashbook.web.dto;

import mr.cjd.site.cashbook.domain.CategoryDirection;

public record CategoryInput(String nameFr, String nameAr, CategoryDirection direction) {}
