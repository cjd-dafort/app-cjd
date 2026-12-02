package mr.cjd.site.cashbook.web;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.cashbook.domain.CategoryService;
import mr.cjd.site.cashbook.web.dto.CategoryDto;
import mr.cjd.site.cashbook.web.dto.CategoryInput;
import mr.cjd.site.cashbook.web.dto.CategoryPatch;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Catégories (FR-009) : lecture ADMIN + TREASURER ; création, modification et suppression ADMIN. */
@RestController
@RequestMapping("/api/admin/cashbook/categories")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class CategoryController {

    private final CategoryService service;

    CategoryController(CategoryService service) {
        this.service = service;
    }

    @GetMapping
    List<CategoryDto> list() {
        return service.list().stream().map(CategoryDto::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    CategoryDto create(@RequestBody CategoryInput input, @AuthenticationPrincipal CurrentUser actor) {
        return CategoryDto.of(service.create(input.nameFr(), input.nameAr(), input.direction(), actor.id()));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    CategoryDto update(
            @PathVariable UUID id, @RequestBody CategoryPatch patch, @AuthenticationPrincipal CurrentUser actor) {
        return CategoryDto.of(service.update(id, patch.nameFr(), patch.nameAr(), patch.active(), actor.id()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    void delete(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        service.delete(id, actor.id());
    }
}
