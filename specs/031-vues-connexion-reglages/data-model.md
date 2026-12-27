# Data model

Aucune table ni migration.

## RolePermission (calculée, lecture seule)
`key`, `label`, `admin`, `editor`, `treasurer` ; 12 lignes, dans l'ordre de l'écran.

## Compte, session, paramètre
Inchangés (SPEC 001 et 002). États d'un compte : `INVITED` → `ACTIVE` ⇄ `DISABLED` ; toujours au moins un
administrateur actif.

## Journal
Nouvelles actions : `USERS_EXPORTED`, `ROLES_EXPORTED`.
