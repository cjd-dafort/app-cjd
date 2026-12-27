# Contrats d'interface — 011.3

| Élément | Emplacement | Contrat |
|---|---|---|
| `ui-toast` | `web/projects/ui/src/lib/toast/` | entrées `message`, `actionLabel` ; sorties `action`, `paused(boolean)` |
| `UndoToast` (service) + `bo-toast-host` | `admin/src/app/shared/` | `show(message, undo?)` ; un seul message à la fois |
| `unsavedChangesGuard`, `HasUnsavedChanges` | `admin/src/app/shared/unsaved-changes.ts` | textes « Des modifications ne sont pas enregistrées. », « Continuer », « Abandonner » |
| Raison d'un bouton | gabarit : `aria-disabled` + `aria-describedby` | une seule raison, la première de l'écran |

Les lots 030 à 037 réutilisent ces éléments et `bo-confirm-dialog`.
