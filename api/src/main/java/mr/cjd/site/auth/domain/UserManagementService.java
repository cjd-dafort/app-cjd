package mr.cjd.site.auth.domain;

import java.time.Clock;
import java.time.Duration;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.auth.infra.LoginTokenRepository;
import mr.cjd.site.auth.infra.RevocationSessions;
import mr.cjd.site.auth.infra.TokenGenerator;
import mr.cjd.site.auth.infra.UserRepository;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Gestion des comptes par l'administrateur (US3) : invitation, renvoi, changement de rôle, désactivation,
 * réactivation. Une transaction par cas d'usage ; chaque action est journalisée (FR-010).
 */
@Service
public class UserManagementService {

    private static final String LAST_ADMIN_MESSAGE = "Il doit rester au moins un administrateur actif.";

    private final UserRepository users;
    private final LoginTokenRepository tokens;
    private final TokenGenerator generator;
    private final RevocationSessions revocation;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final Duration invitationDuration;

    UserManagementService(
            UserRepository users,
            LoginTokenRepository tokens,
            TokenGenerator generator,
            RevocationSessions revocation,
            ApplicationEventPublisher events,
            Clock clock,
            @Value("${cjd.auth.duration-invitation}") Duration invitationDuration) {
        this.users = users;
        this.tokens = tokens;
        this.generator = generator;
        this.revocation = revocation;
        this.events = events;
        this.clock = clock;
        this.invitationDuration = invitationDuration;
    }

    /** Administrateurs d'abord, puis par nom (FR-008). */
    @Transactional(readOnly = true)
    public List<User> list() {
        return users.findAll().stream()
                .sorted(Comparator.comparing(User::getRole).thenComparing(User::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    /** Identifiants des comptes invités dont le lien d'invitation a expiré (clarification 2026-12-18). */
    @Transactional(readOnly = true)
    public Set<UUID> expiredInvitations(List<User> listed) {
        var valid = tokens.findUsersWithValidInvitation(clock.instant());
        var expired = new HashSet<UUID>();
        for (var u : listed) {
            if (u.getStatus() == UserStatus.INVITED && !valid.contains(u.getId())) {
                expired.add(u.getId());
            }
        }
        return expired;
    }

    /** Ferme toutes les sessions d'un compte (SPEC 001.3, FR-006). */
    @Transactional
    public void revokeSessions(UUID actor, UUID id) {
        var now = clock.instant();
        var target = find(id);
        revocation.revokeAll(target.getId());
        log(actor, "SESSIONS_REVOKED", target, "Sessions fermées", target.getName(), List.of(), now);
    }

    /** @throws ApiError 409 si l'adresse (normalisée) est déjà utilisée */
    @Transactional
    public User invite(UUID actor, String name, String email, Role role) {
        var now = clock.instant();
        var address = User.normalize(email);
        if (users.findByEmail(address).isPresent()) {
            throw addressAlreadyUsed();
        }
        User invited;
        try {
            invited = users.saveAndFlush(User.invited(address, name, role, now, actor));
        } catch (DataIntegrityViolationException e) {
            throw addressAlreadyUsed(); // deux invitations simultanées de la même adresse
        }
        sendInvitation(invited, now);
        log(
                actor,
                "INVITATION",
                invited,
                "Invitation envoyée",
                invited.getName() + " (" + role.label() + ")",
                List.of(),
                now);
        return invited;
    }

    /** Génère un nouveau lien de 7 jours qui annule l'ancien (clarification 4). */
    @Transactional
    public void returnInvitation(UUID actor, UUID id) {
        var now = clock.instant();
        var invited = find(id);
        if (invited.getStatus() != UserStatus.INVITED) {
            throw new ApiError(
                    HttpStatus.CONFLICT, "Invitation impossible", "Ce compte n'est pas en attente d'invitation.");
        }
        sendInvitation(invited, now);
        log(actor, "INVITATION_RESENT", invited, "Invitation renvoyée", invited.getName(), List.of(), now);
    }

    /**
     * Change le rôle et/ou le statut d'un compte. Le verrou sur les administrateurs actifs sérialise les demandes
     * simultanées : le système ne peut jamais se retrouver sans administrateur actif (FR-007, R-12).
     */
    @Transactional
    public User update(UUID actor, UUID id, Role newRole, UserStatus newStatus) {
        var now = clock.instant();
        var adminsActive = users.findWithLock(Role.ADMIN, UserStatus.ACTIVE);
        var target = find(id);

        if (newRole != null && newRole != target.getRole()) {
            if (target.isActiveAdmin() && adminsActive.size() <= 1) {
                throw lastAdmin();
            }
            var oldRole = target.getRole();
            target.changeRole(newRole, now, actor);
            // Le rôle est copié dans la session à la connexion : on la ferme pour qu'il soit repris à jour.
            revocation.revokeAll(target.getId());
            log(
                    actor,
                    "ROLE_CHANGED",
                    target,
                    "Rôle changé en " + newRole,
                    target.getName(),
                    List.of(ActivityChange.of(null, oldRole.label(), newRole.label())),
                    now);
        }

        if (newStatus == UserStatus.DISABLED && target.getStatus() != UserStatus.DISABLED) {
            if (target.isActiveAdmin() && adminsActive.size() <= 1) {
                throw lastAdmin();
            }
            var before = statusLabel(target.getStatus());
            target.disable(now, actor);
            revocation.revokeAll(target.getId()); // les sessions ouvertes sont fermées immédiatement (US3.3)
            // Un lien d'invitation ou de connexion encore valable ne doit pas redevenir utilisable à la réactivation.
            tokens.deleteAllNonUsed(target.getId());
            log(
                    actor,
                    "ACCOUNT_DISABLED",
                    target,
                    "Compte désactivé",
                    target.getName(),
                    List.of(ActivityChange.of(null, before, statusLabel(UserStatus.DISABLED))),
                    now);
        } else if (newStatus == UserStatus.ACTIVE && target.getStatus() != UserStatus.ACTIVE) {
            if (target.getStatus() != UserStatus.DISABLED) {
                throw new ApiError(
                        HttpStatus.CONFLICT, "Réactivation impossible", "Seul un compte désactivé peut être réactivé.");
            }
            target.reactivate(now, actor);
            log(
                    actor,
                    "ACCOUNT_REACTIVATED",
                    target,
                    "Compte réactivé",
                    target.getName(),
                    List.of(ActivityChange.of(null, statusLabel(UserStatus.DISABLED), statusLabel(target.getStatus()))),
                    now);
        }
        return target;
    }

    private void sendInvitation(User invited, java.time.Instant now) {
        tokens.deleteNonUsed(invited.getId(), TokenType.INVITATION);
        var token = generator.generate();
        tokens.save(new LoginToken(
                invited.getId(), generator.hash(token), TokenType.INVITATION, now.plus(invitationDuration), now));
        events.publishEvent(new LinkToSend(invited.getEmail(), invited.getName(), TokenType.INVITATION, token));
    }

    private void log(
            UUID actor,
            String action,
            User target,
            String label,
            String detail,
            List<ActivityChange> changes,
            java.time.Instant when) {
        events.publishEvent(
                new ActivityPerformed(actor, action, "USER", target.getId().toString(), label, when)
                        .withDetail(detail)
                        .withChanges(changes));
    }

    private static String statusLabel(UserStatus status) {
        return switch (status) {
            case INVITED -> "Invité";
            case ACTIVE -> "Actif";
            case DISABLED -> "Désactivé";
        };
    }

    private User find(UUID id) {
        return users.findById(id)
                .orElseThrow(() -> new ApiError(HttpStatus.NOT_FOUND, "Introuvable", "Ce compte n'existe pas."));
    }

    private static ApiError addressAlreadyUsed() {
        return new ApiError(HttpStatus.CONFLICT, "Adresse déjà utilisée", "Cette adresse e-mail est déjà utilisée.");
    }

    private static ApiError lastAdmin() {
        return new ApiError(HttpStatus.CONFLICT, "Dernier administrateur", LAST_ADMIN_MESSAGE);
    }
}
