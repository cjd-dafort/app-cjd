package mr.cjd.site.settings.web;

import jakarta.validation.Valid;
import java.io.IOException;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.FileLimits;
import mr.cjd.site.settings.domain.PhoneNormalizer;
import mr.cjd.site.settings.domain.Setting;
import mr.cjd.site.settings.domain.SettingGroup;
import mr.cjd.site.settings.domain.SettingType;
import mr.cjd.site.settings.domain.SettingsService;
import mr.cjd.site.settings.web.dto.AdminGroup;
import mr.cjd.site.settings.web.dto.AdminSetting;
import mr.cjd.site.settings.web.dto.AdminSettings;
import mr.cjd.site.settings.web.dto.SaveResult;
import mr.cjd.site.settings.web.dto.Summary;
import mr.cjd.site.settings.web.dto.ValueBatch;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Paramètres du site, réservés aux administrateurs (contrat : contracts/parametres-api.yaml). */
@RestController
@RequestMapping("/api/admin/settings")
@PreAuthorize("hasRole('ADMIN')")
class SettingsAdminController {

    private final SettingsService service;
    private final UserNames names;

    SettingsAdminController(SettingsService service, UserNames names) {
        this.service = service;
        this.names = names;
    }

    @GetMapping
    AdminSettings read() {
        var settings = service.read();
        var dtos = toDto(settings);
        var groups = new LinkedHashMap<SettingGroup, List<AdminSetting>>();
        for (var group : SettingGroup.values()) {
            groups.put(group, new java.util.ArrayList<>());
        }
        for (int i = 0; i < settings.size(); i++) {
            groups.get(settings.get(i).catalog().group()).add(dtos.get(i));
        }
        return new AdminSettings(
                groups.entrySet().stream()
                        .map(e -> new AdminGroup(e.getKey(), e.getValue()))
                        .toList(),
                service.fieldsToComplete());
    }

    /** Nombre de champs obligatoires à compléter, pour l'en-tête et le tableau de bord (FR-005). */
    @GetMapping("/summary")
    Summary summary() {
        return new Summary(service.fieldsToComplete());
    }

    @PutMapping
    SaveResult save(@AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody ValueBatch batch) {
        var result = service.save(batch.values(), actor.id());
        return new SaveResult(
                toDto(result.modifies()),
                service.fieldsToComplete(),
                result.warnings().stream()
                        .map(a -> new SaveResult.WarningDto(a.field(), a.message()))
                        .toList());
    }

    /** Remplace le logo (PNG ou JPEG, 2 Mo au plus) ; en cas de refus, le logo actuel est conservé. */
    @PostMapping(path = "/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    AdminSetting uploadLogo(@AuthenticationPrincipal CurrentUser actor, @RequestParam("file") MultipartFile file) {
        // La limite multipart générale (15 Mo, SPEC 003) ne protège plus le logo : contrôle explicite à 2 Mo.
        if (file.getSize() > FileLimits.LOGO.toBytes()) {
            throw ApiError.fileTooLarge(FileLimits.LOGO);
        }
        try {
            return toDto(List.of(service.replaceLogo(file.getBytes(), actor.id())))
                    .get(0);
        } catch (IOException e) {
            throw new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Logo invalide", "Le fichier n'a pas pu être lu.");
        }
    }

    private List<AdminSetting> toDto(Collection<Setting> settings) {
        var ids = settings.stream()
                .map(Setting::getUpdatedBy)
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toSet());
        var namesById = names.names(ids);
        return settings.stream().map(p -> toDto(p, namesById)).toList();
    }

    private static AdminSetting toDto(Setting p, java.util.Map<UUID, String> namesById) {
        var key = p.catalog();
        var display = key.type() == SettingType.PHONE ? PhoneNormalizer.group(p.getValue()) : null;
        return new AdminSetting(
                key.key(),
                key.type(),
                key.required(),
                key.sensitive(),
                p.getValue(),
                display,
                key.placeholder(),
                p.toComplete(),
                p.getUpdatedBy() == null ? null : namesById.get(p.getUpdatedBy()),
                p.getUpdatedAt());
    }
}
