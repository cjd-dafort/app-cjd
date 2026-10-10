# Quickstart — validation de la spec 017

## Prérequis
Pile de développement et parcours : voir `web/README.md` (API avec `CJD_COOKIE_SECURE=false CJD_MEDIA_SERVE=true`, `start:admin`, `start:site`, Mailpit). Planches : artifact des maquettes (`BO-PC-Connexion`, `BO-PC-Parametres`).

## Scénarios

| Spec | Vérification | Résultat attendu |
|---|---|---|
| US1.1 | `npx playwright test magic-link --project=desktop` + capture à 1440 px | Panneau d'accroche à gauche, formulaire à droite ; < 1024 px, mise en page mobile |
| US1.2 | idem, états « lien envoyé » et mot de passe | Trois états conformes, textes identiques au mobile |
| US1.3 | `npx playwright test invitation` | Lien magique, invitation et mot de passe reprennent la mise en page |
| US1.4 | navigation clavier (Tab) | Ordre = ordre visuel, focus visible |
| US2.1 | `npx playwright test settings --project=desktop` | Quatre cartes en deux colonnes, pas de section repliée, « Enregistrer » en en-tête |
| US2.2 | `npx playwright test settings --project=mobile` | Comportement mobile inchangé |
| US2.3 | page Utilisateurs à 1440 px | Tableau + rappel des rôles ; invitation fonctionnelle |
| US2.4 | redimensionner 1440 → 1023 → 1440 px en saisissant | Aucune saisie perdue |
| US3.1-3.2 | `npm test` (media-picker) + `npx playwright test media` | Dépôt accepté / refusé comme le bouton |
| US3.3-3.5 | `npm test` (media-crop) + parcours clavier seul | Recadrage faisable sans souris ; tactile inchangé |
| US4 | consulter l'artifact et `docs/reference/…` | `BO-PC-Action` (006) et `BO-PC-Message` (009) tracées ; planches à concevoir listées |
| Non-régression | `npx playwright test` et `npm run lighthouse` | Parcours verts dans les deux formats, balayage 360-1920 px sans débordement |

Avant de déclarer fini : `cd web && npm run build && npm test`.
