package mr.cjd.site.dashboard.web;

import com.fasterxml.jackson.annotation.JsonInclude;
import mr.cjd.site.cashbook.api.CashTodoApi;
import mr.cjd.site.messages.api.MessagesApi;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Compteurs du backoffice, relus à chaque navigation : pastilles du menu (SPEC 009, SPEC 026). Chaque champ n'est
 * renseigné que pour les rôles qui y ont droit : {@code unreadMessages} pour les administrateurs et les éditeurs (le
 * trésorier n'a pas accès aux messages, SPEC 009, FR-012) ; {@code pendingExpenses} (dépenses à valider) pour les
 * administrateurs, qui les valident (même règle que la liste « À faire », SPEC 011).
 */
@RestController
@RequestMapping("/api/admin/counters")
class CountersController {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Counters(Integer unreadMessages, Integer pendingExpenses) {}

    private final MessagesApi messages;
    private final CashTodoApi cash;

    CountersController(MessagesApi messages, CashTodoApi cash) {
        this.messages = messages;
        this.cash = cash;
    }

    @GetMapping
    Counters read(Authentication authentication) {
        boolean admin = has(authentication, "ROLE_ADMIN");
        boolean readsMessages = admin || has(authentication, "ROLE_EDITOR");
        return new Counters(
                readsMessages ? messages.unreadCount() : null,
                admin ? cash.pendingExpenses().count() : null);
    }

    private static boolean has(Authentication authentication, String authority) {
        return authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals(authority));
    }
}
