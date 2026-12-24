package mr.cjd.site.settings.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.Language;
import mr.cjd.site.media.api.MediaStorage;
import mr.cjd.site.settings.api.PublicSettings;
import mr.cjd.site.settings.api.PublicValue;
import mr.cjd.site.settings.api.SettingsApi;
import mr.cjd.site.settings.infra.CachePublic;
import mr.cjd.site.settings.infra.LogoProcessing;
import mr.cjd.site.settings.infra.SettingRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Lecture et écriture des paramètres du site (SPEC 002). */
@Service
public class SettingsService implements SettingsApi {

    /** Avertissement non bloquant, rattaché à un champ (ex. domaine incohérent). */
    public record Warning(String field, String message) {}

    /** Paramètres réellement modifiés par un enregistrement, et avertissements éventuels. */
    public record Result(List<Setting> modifies, List<Warning> warnings) {}

    private final SettingRepository settings;
    private final Normalizers normalizers;
    private final CachePublic cache;
    private final MediaStorage storage;
    private final LogoProcessing processingLogo;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final org.springframework.core.env.Environment environment;

    SettingsService(
            SettingRepository settings,
            Normalizers normalizers,
            CachePublic cache,
            MediaStorage storage,
            LogoProcessing processingLogo,
            ApplicationEventPublisher events,
            Clock clock,
            org.springframework.core.env.Environment environment) {
        this.settings = settings;
        this.normalizers = normalizers;
        this.cache = cache;
        this.storage = storage;
        this.processingLogo = processingLogo;
        this.events = events;
        this.clock = clock;
        this.environment = environment;
    }

    /** Tous les paramètres, dans l'ordre du catalogue (groupes puis clés), pour l'administration. */
    @Transactional(readOnly = true)
    public List<Setting> read() {
        return settings.findAll().stream()
                .sorted(Comparator.comparing(p -> p.catalog().ordinal()))
                .toList();
    }

    /**
     * Enregistre un lot de valeurs de façon atomique (FR-009) : tout est validé avant la première écriture, et une seule
     * erreur annule le lot entier. Le dernier enregistrement l'emporte (pas de contrôle de version, R-03).
     */
    @Transactional
    public Result save(Map<String, String> values, UUID actor) {
        var errors = new ArrayList<ApiError.FieldError>();
        var warnings = new ArrayList<Warning>();
        var normalized = new LinkedHashMap<SettingKey, String>();
        for (var entry : values.entrySet()) {
            var key = SettingKey.since(entry.getKey());
            if (key.isEmpty()) {
                errors.add(new ApiError.FieldError(entry.getKey(), "Paramètre inconnu."));
                continue;
            }
            var result = normalizers.normalize(key.get(), entry.getValue());
            if (result.isError()) {
                errors.add(new ApiError.FieldError(entry.getKey(), result.error()));
            } else {
                normalized.put(key.get(), result.value());
                if (result.warning() != null) {
                    warnings.add(new Warning(entry.getKey(), result.warning()));
                }
            }
        }
        if (!errors.isEmpty()) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Saisie invalide",
                    "Certains champs sont invalides ; rien n'a été enregistré.",
                    null,
                    errors);
        }
        var modifies = new ArrayList<Setting>();
        var now = clock.instant();
        for (var entry : normalized.entrySet()) {
            var setting = settings.findById(entry.getKey().key()).orElseThrow();
            var old = setting.getValue();
            if (setting.define(entry.getValue(), actor, now)) {
                modifies.add(setting);
                trace(entry.getKey(), old, entry.getValue(), actor, now);
            }
        }
        if (!modifies.isEmpty()) {
            events.publishEvent(new SettingsUpdated());
        }
        return new Result(modifies, warnings);
    }

    @Override
    @Transactional
    public void importDemoLogo(byte[] content, UUID author) {
        if (!environment.getProperty("cjd.demo.mode", Boolean.class, false)) {
            throw new IllegalStateException("Import de démonstration refusé : le mode démonstration est inactif");
        }
        var current = settings.findById(SettingKey.LOGO.key()).orElseThrow().getValue();
        if (current == null || current.isBlank()) {
            replaceLogo(content, author);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<byte[]> logoPng() {
        var key =
                settings.findById(SettingKey.LOGO.key()).map(Setting::getValue).orElse(null);
        if (key == null || key.isBlank()) {
            return Optional.empty();
        }
        try (var in = storage.read(key)) {
            return Optional.of(in.readAllBytes());
        } catch (java.io.IOException | RuntimeException e) {
            return Optional.empty();
        }
    }

    /**
     * Remplace le logo : le fichier est vérifié et réencodé, enregistré sous une clé neuve, puis l'ancien est supprimé
     * <strong>après</strong> la validation de la transaction. Si la transaction échoue, le nouveau fichier est retiré et
     * l'ancien logo reste en place (R-05).
     */
    @Transactional
    public Setting replaceLogo(byte[] bytes, UUID actor) {
        var png = processingLogo.process(bytes);
        var setting = settings.findById(SettingKey.LOGO.key()).orElseThrow();
        var old = setting.getValue();
        var key = "logo/" + UUID.randomUUID() + ".png";
        storage.save(key, new java.io.ByteArrayInputStream(png), "image/png");
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_COMMITTED) {
                    if (old != null && !old.isBlank() && !old.equals(key)) {
                        deleteWithoutFailure(old);
                    }
                } else {
                    deleteWithoutFailure(key);
                }
            }
        });
        var now = clock.instant();
        setting.define(key, actor, now);
        trace(SettingKey.LOGO, old, key, actor, now);
        events.publishEvent(new SettingsUpdated());
        return setting;
    }

    /**
     * Une entrée de journal par champ réellement modifié (FR-006, R-07), écrite dans la même transaction. Pour un champ
     * sensible (adresses e-mail, logo), seul le fait du changement est consigné, jamais les valeurs.
     */
    private void trace(SettingKey key, String old, String fresh, UUID actor, java.time.Instant when) {
        var label = key.sensitive()
                ? key.label() + " modifié"
                : key.label() + " : " + orEmpty(old) + " → " + orEmpty(fresh);
        events.publishEvent(new ActivityPerformed(actor, "SETTING_UPDATED", "setting", key.key(), label, when)
                .withDetail(key.label())
                .withChanges(List.of(
                        key.sensitive()
                                ? ActivityChange.masked(null)
                                : ActivityChange.of(null, displayed(key, old), displayed(key, fresh)))));
    }

    private static String displayed(SettingKey key, String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return switch (key.type()) {
            case PHONE -> PhoneNormalizer.group(value);
            case DATE -> ActivityChange.day(LocalDate.parse(value));
            default -> value;
        };
    }

    private static String orEmpty(String value) {
        return value == null || value.isBlank() ? "(vide)" : value;
    }

    private void deleteWithoutFailure(String key) {
        try {
            storage.delete(key);
        } catch (RuntimeException e) {
            // Un fichier orphelin est sans gravité ; il ne doit pas faire échouer l'enregistrement.
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<String> donationNumber(String accountType) {
        var key = switch (accountType) {
            case "BANKILY" -> SettingKey.DONATION_BANKILY;
            case "MASRVI" -> SettingKey.DONATION_MASRVI;
            default -> null;
        };
        if (key == null) {
            return Optional.empty();
        }
        return settings.findById(key.key()).filter(p -> !p.empty()).map(Setting::getValue);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<String> messagesRecipient() {
        return settings.findById(SettingKey.MESSAGES_RECIPIENT_EMAIL.key())
                .filter(p -> !p.empty())
                .map(Setting::getValue);
    }

    @Override
    @Transactional(readOnly = true)
    public int fieldsToComplete() {
        return (int) settings.findAll().stream().filter(Setting::toComplete).count();
    }

    @Override
    @Transactional(readOnly = true)
    public List<String> labelsToComplete() {
        return settings.findAll().stream()
                .filter(Setting::toComplete)
                .map(Setting::catalog)
                .sorted(java.util.Comparator.comparingInt(SettingKey::ordinal))
                .map(SettingKey::label)
                .toList();
    }

    @Override
    public PublicSettings publicItem(Language language) {
        return cache.read(language, () -> buildPublic(language));
    }

    /** Valeur renseignée, ou repère si le paramètre est obligatoire ; un paramètre facultatif vide est omis (FR-003). */
    @Transactional(readOnly = true)
    PublicSettings buildPublic(Language language) {
        var byKey = new LinkedHashMap<String, Setting>();
        settings.findAll().forEach(p -> byKey.put(p.getKey(), p));
        var publicItem = new LinkedHashMap<String, PublicValue>();
        for (var key : SettingKey.values()) {
            if (!key.exposed() || (key.language() != null && key.language() != language)) {
                continue;
            }
            var setting = byKey.get(key.key());
            if (setting != null && !setting.empty()) {
                publicItem.put(key.publicKey(), publicValue(key, setting.getValue()));
            } else if (key.required()) {
                publicItem.put(key.publicKey(), PublicValue.placeholder(key.placeholder()));
            }
        }
        return new PublicSettings(publicItem);
    }

    private PublicValue publicValue(SettingKey key, String value) {
        return switch (key.type()) {
            case PHONE -> PublicValue.withValue(value, PhoneNormalizer.group(value));
            case IMAGE -> PublicValue.withValue(storage.urlPublic(value).toString(), null);
            default -> PublicValue.withValue(value, null);
        };
    }
}
