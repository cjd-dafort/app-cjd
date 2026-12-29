package mr.cjd.site.cashbook.web;

import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.cashbook.domain.AccountService;
import mr.cjd.site.cashbook.domain.TransactionService;
import mr.cjd.site.cashbook.web.dto.AccountDto;
import mr.cjd.site.cashbook.web.dto.AccountInput;
import mr.cjd.site.cashbook.web.dto.AccountList;
import mr.cjd.site.cashbook.web.dto.AccountPatch;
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

/** Comptes de trésorerie (US1) : administrateurs et trésoriers (contrat : contracts/cashbook-api.yaml). */
@RestController
@RequestMapping("/api/admin/cashbook/accounts")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class AccountController {

    private final AccountService service;

    private final TransactionService transactions;

    AccountController(AccountService service, TransactionService transactions) {
        this.service = service;
        this.transactions = transactions;
    }

    @GetMapping
    AccountList list(@AuthenticationPrincipal CurrentUser actor) {
        var overview = service.overview();
        return new AccountList(
                overview.accounts().stream().map(AccountDto::of).toList(),
                overview.total(),
                overview.pendingCount(),
                overview.pendingAmount(),
                overview.fiscalYear().start(),
                actor.admin(),
                transactions.validationThreshold());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    AccountDto create(@RequestBody AccountInput input, @AuthenticationPrincipal CurrentUser actor) {
        return AccountDto.of(service.create(input.name(), input.type(), input.openingBalance(), actor.id()));
    }

    @PatchMapping("/{id}")
    AccountDto update(
            @PathVariable UUID id, @RequestBody AccountPatch patch, @AuthenticationPrincipal CurrentUser actor) {
        return AccountDto.of(
                service.update(id, patch.name(), patch.active(), patch.openingBalance(), patch.version(), actor.id()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        service.delete(id, actor.id());
    }
}
