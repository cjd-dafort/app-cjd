# Data Model: Utilisateurs et rôles (SPEC 001.3)

Aucune table ni colonne nouvelle. Entités existantes (SPEC 001, `specs/001-auth-utilisateurs/data-model.md`).

## User (existant)
`id`, `name`, `email` (unique, normalisé), `role` ∈ {ADMIN, EDITOR, TREASURER}, `status` ∈ {INVITED, ACTIVE,
DISABLED}, `passwordHash?`, `lastActivity?`.

Transitions :
- invite → INVITED ; ouverture du lien → ACTIVE
- ACTIVE/INVITED → DISABLED (sessions fermées, jetons non utilisés supprimés) — refusé pour le dernier ADMIN ACTIVE
- DISABLED → ACTIVE (s'il s'est déjà connecté) ou INVITED (sinon ; renvoi d'invitation nécessaire)
- changement de rôle : refusé pour le dernier ADMIN ACTIVE ; ferme les sessions de la cible

## LoginToken (existant)
Type INVITATION : expiration 7 jours ; un seul non utilisé par utilisateur (renvoi = suppression puis création).

## UserDto (vue, modifiée)
+ `invitationExpired: boolean` (vrai si INVITED sans invitation valable).

## RolePermissionMatrix (front, statique)
Liste ordonnée de `{ labelKey, admin: bool, editor: bool, treasurer: bool }` (voir research.md R3).
