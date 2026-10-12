package mr.cjd.site.messages.web;

import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.util.Map;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.Language;
import mr.cjd.site.messages.domain.MessageService;
import mr.cjd.site.messages.domain.MessageValidation;
import mr.cjd.site.messages.web.dto.MessageInput;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Envoi du formulaire de contact, sans session ni cookie (contrat : contracts/messages-api.yaml). Deux formes : JSON
 * (cas normal, 201) et formulaire classique sans JavaScript (303 vers le site, R-01). Succès, doublon, champ piège et
 * limite atteinte reçoivent la même réponse : rien n'est révélé à un robot.
 */
@RestController
@RequestMapping("/api/public/messages")
class PublicMessageController {

    private final MessageService service;
    private final String siteUrl;

    PublicMessageController(MessageService service, @Value("${cjd.site-url}") String siteUrl) {
        this.service = service;
        this.siteUrl = siteUrl.endsWith("/") ? siteUrl.substring(0, siteUrl.length() - 1) : siteUrl;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<Map<String, Boolean>> send(@RequestBody MessageInput input, HttpServletRequest request) {
        service.receive(raw(input), input.website(), request.getRemoteAddr());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("received", true));
    }

    /** Repli sans JavaScript : toute issue redirige vers la section « Contact » du site, dans la langue du formulaire. */
    @PostMapping(consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    ResponseEntity<Void> sendForm(@RequestParam Map<String, String> form, HttpServletRequest request) {
        var language = languageOf(form.get("language"));
        var input = new MessageInput(
                form.get("name"),
                form.get("contact"),
                form.get("profile"),
                form.get("text"),
                form.get("language"),
                form.get("website"));
        String outcome;
        try {
            service.receive(raw(input), input.website(), request.getRemoteAddr());
            outcome = "sent";
        } catch (ApiError e) {
            outcome = "error";
        }
        var target = URI.create(siteUrl + "/" + language.code() + "?contact=" + outcome + "#contact-form");
        return ResponseEntity.status(HttpStatus.SEE_OTHER)
                .header(HttpHeaders.LOCATION, target.toString())
                .build();
    }

    private static MessageValidation.Raw raw(MessageInput input) {
        return new MessageValidation.Raw(
                input.name(), input.contact(), input.profile(), input.text(), input.language());
    }

    /** La langue de retour est bornée à fr ou ar : jamais une adresse fournie par le client. */
    private static Language languageOf(String code) {
        try {
            return Language.since(code);
        } catch (ApiError e) {
            return Language.FR;
        }
    }
}
