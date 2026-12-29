# Data model — SPEC 006.3

## Migration `V033_1__action_figures.sql`

| Table | Changement |
|---|---|
| `action_result` | `value text` (1 à 15 caractères, non vide) ; `admitted` et `total` facultatifs ; `value` obligatoire (déclencheur pour N-1) |
| `action` | `action_published_complete` sans `title_ar` |

`value` = `total` si `admitted = total`, sinon `admitted / total`. Positions `0..3` conservées (anciennes lignes) ; la
limite de 3 est appliquée par l'API.

## Règles

- **Enregistrer** : titre FR, date, année ; au plus 3 chiffres ; `value` obligatoire pour chaque chiffre envoyé.
- **Publier** : en plus description FR, photo décrite en français, libellé FR de chaque chiffre.
- **Version arabe publiable** : `title.ar` rempli et (`description.fr` vide ou `description.ar` rempli).

## Journal

`action.featured` : « Action « … » : mise à la une de 2025-2026 » ; `action.unfeatured` : « … : retirée de la une de 2025-2026 ».
