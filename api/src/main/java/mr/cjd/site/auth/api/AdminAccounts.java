package mr.cjd.site.auth.api;

import java.util.Optional;
import java.util.UUID;

/** Comptes administrateurs, pour une commande d'exploitation lancée sans session (SPEC 038). */
public interface AdminAccounts {

    /** Administrateur actif ayant cette adresse ; vide s'il n'existe pas, est désactivé ou a un autre rôle. */
    Optional<UUID> findActiveAdmin(String email);
}
