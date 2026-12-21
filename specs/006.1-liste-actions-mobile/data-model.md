# Data Model: Liste des actions sur mobile (SPEC 006.1)

**Aucun changement de données ni de migration.** La liste lit la réponse existante de `GET /api/admin/actions`
(SPEC 006, `specs/006-actions/data-model.md` et `contracts/actions-api.yaml`).

## Données lues (modèle front `ActionList`, inchangé)

| Champ | Usage dans la liste |
|---|---|
| `schoolYears[]` (`start`, `label`) | segments d'année, du plus récent au plus ancien |
| `currentSchoolYear` | année affichée à l'ouverture (bascule au 1er septembre, SPEC 006) |
| `actions[].id` | lien `/actions/:id` |
| `actions[].schoolYear` | filtre de l'année choisie ; compteur par année (toutes les actions, brouillons compris) |
| `actions[].title` | titre FR ; « Sans titre » si vide (cas impossible après enregistrement) |
| `actions[].status` | `DRAFT` → « Brouillon », `PUBLISHED` → « Publié », `PUBLISHED_MODIFIED` → « Modifications non publiées » |
| `actions[].arIncomplete` | mention « AR incomplet » |
| `actions[].featured`, `position` | ordre du site (mise en avant d'abord) ; pastille « Mise en avant » |
| `actions[].thumbnail` | vignette, ou emplacement neutre si `null` |
| `actions[].updatedBy`, `updatedAt` | ligne « modifié par … » |

## État d'écran (signaux de `ActionsPage`, existants)

- `year` : année choisie ; initialisée à `currentSchoolYear`, conservée tant qu'elle existe dans `schoolYears`.
- `search`, `status` : filtres de la SPEC 006 ; n'affectent pas les compteurs.
- `editing` : un éditeur est ouvert ; au téléphone, la liste est alors masquée (sans être détruite).
