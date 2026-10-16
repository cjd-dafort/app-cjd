package mr.cjd.site.dashboard.web;

import com.fasterxml.jackson.annotation.JsonInclude;
import mr.cjd.site.messages.api.MessagesApi;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Compteurs du backoffice (badge de l'onglet « Messages »). {@code unreadMessages} n'est renseigné que pour les
 * administrateurs et les éditeurs : le trésorier n'a pas accès aux messages (SPEC 009, FR-012). La SPEC 011 l'étendra.
 */
@RestController
@RequestMapping("/api/admin/counters")
class CountersController {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Counters(Integer unreadMessages) {}

    private final MessagesApi messages;

    CountersController(MessagesApi messages) {
        this.messages = messages;
    }

    @GetMapping
    Counters read(Authentication authentication) {
        boolean reads = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN")
                        || a.getAuthority().equals("ROLE_EDITOR"));
        return new Counters(reads ? messages.unreadCount() : null);
    }
}
