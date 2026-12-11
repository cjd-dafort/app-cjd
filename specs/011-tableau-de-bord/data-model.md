# Data Model — SPEC 011

## `audit_log` (existante, SPEC 001)

| Colonne | Type | Note |
|---|---|---|
| `id` | bigint identity | clé |
| `user_id` | uuid null → `users.id` | auteur ; null pour une tâche automatique |
| `action` | text | code de l'action (`news.published`, `cash.transaction.validated`, `LOGIN`…) |
| `content_type` | text | sorte d'objet (`ACTION`, `NEWS`, `CASH_TRANSACTION`, `MEMBER`, `USER`, `setting`…) |
| `content_id` | text null | identifiant de l'objet |
| `label` | text | libellé français, sans e-mail ni jeton |
| `created_at` | timestamptz | date |

Migration `V011__audit_log.sql` : index `audit_log_user_created (user_id, created_at DESC)` et `audit_log_type_created (content_type, created_at)`. Aucune colonne nouvelle.

Conservation : 24 mois hors finance ; finance (`CASH_*`, `MEMBER`, `DUE`) 10 ans `[À CONFIRMER]`.

## Objets calculés (jamais stockés)

- `TodoItem` : `type` (`NEW_MESSAGES`, `MISSING_ARABIC`, `DRAFTS`, `SETTINGS_TO_COMPLETE`, `FIGURES_TO_CONFIRM`, `EXPENSES_TO_VALIDATE`, `REJECTED_EXPENSES`, `LATE_DUES`), `kind` (`ACTION`, `NEWS`, `ABOUT`, `HERO`, `FINDINGS`, ou null), `count` (> 0), `titles` (≤ 3), `itemId` (si `count` = 1 et adressable), `amount` (MRU, dépenses en attente), `period` (exercice des cotisations).
- `ActivityEntry` : `actorName`, `label`, `contentType`, `at`.
- `DashboardAction` : `id`, `title`, `place`, `date`, `status` (`DRAFT`, `PUBLISHED`, `PUBLISHED_MODIFIED`), `arabicComplete`, `updatedAt`, `photo` (`PublicImage` ou null).
- `RecentMessage` : `id`, `name`, `excerpt` (≤ 140 caractères), `receivedAt`, `unread`.

## Interfaces publiques ajoutées

| Module | Interface | Méthodes |
|---|---|---|
| `content` | `ContentTodoApi` | `missingArabic()`, `drafts()`, `currentSchoolYear()`, `currentYearActions(limit)` → `PendingContent(kind, id, title)`, `ActionSummary` |
| `messages` | `MessagesApi` | `+ recent(int limit)` |
| `settings` | `SettingsApi` | `+ labelsToComplete()` |
| `cashbook` | `CashTodoApi` | `pendingExpenses()` → `(count, amount)`, `rejectedCount()` |
| `members` | `DuesTodoApi` | `lateDues()` → `(count, fiscalYear)` |
