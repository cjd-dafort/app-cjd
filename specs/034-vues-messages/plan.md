# Plan — Vues PC : messages (SPEC 034)

**Spec** : [spec.md](spec.md). Étend le module `messages` (SPEC 009) et réutilise la liste commune (SPEC 011.2). Aucune
dépendance ajoutée.

## Données

`V037__message_deletion.sql` : `deleted_at timestamptz`, `deleted_by uuid` (nullables, compatibles N-1 : une version
précédente ignore les colonnes). Toutes les lectures excluent `deleted_at is not null` (liste, nombres, recherche,
exports, tableau de bord, pastille, copies e-mail). Une tâche horaire efface définitivement les messages supprimés
depuis plus d'une heure.

## API (`/api/admin/messages`, ADMIN et EDITOR sauf mention)

| Route | Rôle | Contrat |
|---|---|---|
| `GET` | | `status` (`UNREAD`, `TO_HANDLE`, `HANDLED`), `q` (nom, texte, profil), `profile`, `language`, `sort` (`RECEIVED` défaut, `NAME`, `PROFILE`, `STATUS`), `direction`, `page`, `size` ; `counts.toHandle` ajouté |
| `GET /ids` | | mêmes filtres : identifiants de tout le résultat, dans l'ordre |
| `PUT /status` | | `{items:[{id,status}]}` → `{changed:[{id,status}]}` (statut d'avant) ; sert aussi à annuler |
| `DELETE /{id}` | ADMIN | suppression annulable |
| `POST /deletions`, `POST /restorations` | ADMIN | `{ids}` → `{ids}` réellement supprimés ou restaurés |
| `POST /export.xlsx`, `/export.pdf` | ADMIN | `{ids}` ; `ListExport` |
| `GET /export.csv` | ADMIN | conservé pour le téléphone |

Journal : `message.restored` ajouté au catalogue ; les actions groupées écrivent une ligne par message.

## Web (`pages/messages`)

- `messages-page` : au-delà de 1024 px, rend `bo-messages-desktop` ; au téléphone, rien ne change.
- `messages-desktop` : `ui-data-list` + `ListState` ; la fiche ouverte suit l'adresse `/messages/:id` (lien de l'e-mail).
- `message-panel` : fiche à droite (brouillon de note, réponses, statut, suppression) ; la saisie non enregistrée est
  protégée par `LeaveConfirm` et `unsavedChangesGuard`.
- Annulation : `UndoToast`.

## Constitution

Bilinguisme : backoffice en français, textes des visiteurs en `dir="auto"`. Données personnelles : effacement réel
après le délai, note jamais exportée, journal sans contenu. Aucun écart.
