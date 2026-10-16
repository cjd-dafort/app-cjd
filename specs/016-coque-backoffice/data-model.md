# Data Model: Coque du backoffice

Aucune table, aucune migration. Modèle de l'interface seulement.

## NavItem (entrée de navigation)

| Champ | Type | Règle |
|---|---|---|
| `id` | texte unique | `dashboard`, `home-page`, `findings`, `actions`, `news`, `board`, `partners`, `messages`, `cash`, `dues`, `reports`, `settings`, `users` |
| `label` | texte | libellé français de la maquette |
| `route` | texte | route Angular ; `fragment` facultatif |
| `icon` | nom d'icône | clé du dictionnaire de `ui-icon` |
| `roles` | liste de rôles | rôles qui voient l'entrée |
| `delivered` | booléen | l'écran existe (R-03) |
| `tab` | rang ou absent | place dans la barre d'onglets « bureau » |
| `treasurerTab` | rang ou absent | place dans la barre « trésorier » (SPEC 013) |

## NavGroup

`title` (vide pour « Tableau de bord ») + liste ordonnée de `NavItem` : *Contenu du site*, *Échanges*, *Finances*, *Réglages*.

## Badge

Dérivé, jamais stocké : `settings` → `fieldsToComplete` (SPEC 002) formaté « N à compléter » ; autres entrées sans pastille tant que leur spec ne la fournit pas.

## Règles de validation

- Une entrée `delivered` DOIT avoir une route déclarée (test).
- Une entrée sans rôle autorisé n'est jamais affichée.
- Les onglets sont au plus 5 ; le dernier est toujours « Plus ».
