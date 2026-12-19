# Data Model — Mon compte (001.2)

**Aucune migration Flyway.** Entités existantes (SPEC 001), réutilisées.

## Compte utilisateur (`users`)
| Champ | Modifiable ici | Règle |
|---|---|---|
| `name` | oui | `strip()`, 1 à 100 caractères, non vide |
| `email`, `role`, `status` | non | lecture seule (SPEC 001.3 pour l'administrateur) |
| `password_hash` | oui (via `PUT /me/password`) | 10 à 128 caractères, haché (Argon2id/bcrypt déjà configuré) ; jamais renvoyé ni journalisé |
| `updated_at`, `updated_by` | mis à jour au renommage | `updated_by` = soi-même |

Transition : renommage et changement de mot de passe n'altèrent ni statut ni rôle.

## Session (`spring_session` + `spring_session_attributes`, Spring Session JDBC)
Vue calculée, non persistée à part :
| Champ exposé | Source |
|---|---|
| `id` (opaque) | HMAC du session id (R-02) |
| `device` | attribut `device` (User-Agent abrégé) -> libellé appareil/navigateur, repli générique |
| `lastActivity` | `last_access_time` |
| `createdAt` | `creation_time` |
| `current` | session id de la requête |

Règles : une session n'est visible que si `principal_name` = id de l'utilisateur connecté ; la session courante ne se ferme pas par la liste.

## Journal d'activité
Nouveaux types : `PASSWORD_CHANGED`, `ACCOUNT_RENAMED` ; réutilisé : `SESSIONS_REVOKED`. Contenu : acteur, cible (soi), libellé, horodatage ; jamais de secret.
