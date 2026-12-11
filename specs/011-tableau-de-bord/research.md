# Research — SPEC 011 Tableau de bord et journal d'activité

## R-01 Journal existant plutôt que nouvelle table

- **Décision** : réutiliser `audit_log` (V001, renommée V004.1) et l'événement `ActivityPerformed` (`common`), enregistré par `AuditLogListener` avant le commit de l'émetteur.
- **Raison** : tous les modules livrés l'alimentent déjà (actions, actualités, accroche, constat, qui sommes-nous, bureau, médias, messages, paramètres, utilisateurs, caisse, membres, cotisations). Une seconde table dupliquerait l'écriture.
- **Écarté** : table `journal_activite` du premier jet (nom français, contraire à l'ADR-0008, et doublon).

## R-02 Calcul à la lecture par les interfaces publiques

- **Décision** : `DashboardService` appelle une interface par module : `ContentTodoApi`, `MessagesApi`, `SettingsApi`, `FindingsApi.toConfirmCount()`, `CashTodoApi`, `DuesTodoApi`, `UserNames`. Chaque appel est une requête bornée (comptage ou `LIMIT`).
- **Raison** : FR-001 (état réel), modularité Modulith, pas de dénormalisation à tenir à jour ; un élément disparaît dès que sa cause est traitée.
- **Écarté** : compteurs stockés mis à jour par événements (risque d'écart, rien à gagner à cette échelle).

## R-03 Un élément par type et par sorte de contenu

- **Décision** : `MISSING_ARABIC` et `DRAFTS` produisent un élément par sorte (`ACTION`, `NEWS`, `ABOUT`, `HERO`, `FINDINGS`). L'élément porte le nombre, jusqu'à 3 titres et l'identifiant quand il est seul.
- **Raison** : SC-002 exige que chaque élément mène à l'écran où il se traite ; une ligne qui mêle actions et actualités n'a pas de destination unique.
- **Lien** (calculé par le front, `todo-links.ts`) : élément seul → éditeur (`/actions/:id`, `/news/:id`) ; sinon liste (`/actions`, `/news`) ; `ABOUT` → `/about`, `HERO` → `/home-page`, `FINDINGS` → `/findings` ; messages → `/messages` ; paramètres → `/settings` ; dépenses → `/cash?status=PENDING|REJECTED` ; cotisations → `/dues?status=LATE`. Les écrans caisse et cotisations lisent ce filtre à l'ouverture.

## R-04 Filtrage par rôle

| Élément | ADMIN | EDITOR | TREASURER |
|---|---|---|---|
| `NEW_MESSAGES` | oui | oui | — |
| `MISSING_ARABIC` (actions, actualités, qui sommes-nous) | oui | oui | — |
| `DRAFTS` actions, actualités | oui | oui | — |
| `DRAFTS` accroche, constat | oui | — | — |
| `SETTINGS_TO_COMPLETE` | oui | — | — |
| `FIGURES_TO_CONFIRM` | oui | — | — |
| `EXPENSES_TO_VALIDATE` | oui | — | — |
| `REJECTED_EXPENSES` | — | — | oui |
| `LATE_DUES` | — | — | oui |
| Actions de l'année, messages récents | oui | oui | — |

Le trésorier ne voit que la finance (scénario 3) ; l'administrateur ne reçoit pas les éléments propres au trésorier (spec d'origine : « pour le trésorier »). Les données des sections refusées ne sont **pas calculées** (pas seulement masquées) : le JSON les omet.

## R-05 Fil d'activité : portée par rôle

- **Décision** : `ActivityScope` classe chaque `content_type` : finance (`CASH_*`, `DUE*` dont `DUE_EXPORT`, `MEMBER`) ; éditorial = **liste explicite** des écrans de l'éditeur (`ACTION`, `NEWS`, `ABOUT`, `BOARD_MEMBER`, `PARTNER`, `AUDIENCE`, `MEDIA`, `MESSAGE`). Tout autre type (administration, accroche, constat, type futur) n'est visible que de l'administrateur. ADMIN voit tout, EDITOR l'éditorial, TREASURER la finance (revue sécurité du 2026-12-11). L'action `LOGIN` est exclue partout (bruit, et ce n'est pas une « activité de l'équipe »).
- **Raison** : le journal financier contient montants et noms de membres (données personnelles, SPEC 014) que l'éditeur n'a pas à voir.
- **Auteur** : prénom affiché (premier mot du nom de `UserNames`) ; entrée sans auteur (publication programmée, nettoyage des médias) → « Publication automatique ».

## R-06 Conservation (FR-003)

- **Décision** : tâche planifiée quotidienne (03:45, Africa/Nouakchott) : supprime les entrées de plus de 24 mois hors finance, et toutes celles de plus de 10 ans. Durée financière en propriété `cjd.audit-log.finance-retention` (défaut `P10Y`, `[À CONFIRMER]` par le bureau).
- **Index** `V011__audit_log.sql` : `(user_id, created_at DESC)` pour le filtre par auteur, `(content_type, created_at)` pour la purge.

## R-07 Dates relatives (FR-004)

- **Décision** : fonction pure `relativeDate(iso, now)` dans `ui`, fuseau `Africa/Nouakchott` : « à l'instant » (< 1 min), « il y a 5 min », « il y a 2 h » (même jour), « hier à 18:40 », jour de la semaine (« lundi ») jusqu'à 6 jours, puis date complète « 12 septembre 2026 ». Majuscule initiale à l'affichage en début de ligne.
- **Écarté** : `Intl.RelativeTimeFormat` seul (ne produit ni « hier à 18:40 » ni le jour de la semaine).

## R-08 Écran du journal sans planche

- **Décision** : écran `/activity` (administrateur, groupe « Réglages ») : filtres période (du / au) et auteur, liste paginée réutilisant `ui-activity-feed`, en-tête `bo-page-header`. Même balisage aux deux formats, colonnes de filtres côte à côte au-delà de 1024 px.
- **Risque** : pas de planche `BO-*-Journal` dans la maquette → `[À CONFIRMER]` auprès du bureau.

## R-09 Champ « Rechercher » de la planche PC

Hors périmètre (aucune exigence) ; non livré. Le bouton « Nouvelle action » de l'en-tête PC et les deux raccourcis mobiles couvrent US3. « Voir le site » est déjà dans la coque (SPEC 016).
