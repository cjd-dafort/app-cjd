# Contrat : `/api/admin/users` (rôle ADMIN ; 401 sans session, 403 pour EDITOR/TREASURER)

| Méthode | Chemin | Statut | Nouveau ? |
|---|---|---|---|
| GET | `/api/admin/users` | 200 `UserDto[]` | champ `invitationExpired` ajouté |
| POST | `/api/admin/users` | 201 `UserDto` ; 409 adresse déjà utilisée | existant |
| PATCH | `/api/admin/users/{id}` `{role?, status?}` | 200 ; 409 dernier administrateur ; 404 | existant |
| POST | `/api/admin/users/{id}/invitation` | 204 ; 409 si non INVITED | existant |
| DELETE | `/api/admin/users/{id}/sessions` | 204 ; 404 | **nouveau** |

`UserDto` : `{ id, name, initials, email, role, status, loginMethod, lastActivity, invitationExpired }`.
Erreurs au format `ApiError` existant (problem+json, message en français).
Journal : `SESSIONS_REVOKED` (nouveau) en plus de `USER_INVITED`, `INVITATION_RESENT`, `ROLE_CHANGED`,
`ACCOUNT_DISABLED`, `ACCOUNT_REACTIVATED`.
