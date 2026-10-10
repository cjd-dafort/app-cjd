# Écart entre le code et la spécification fonctionnelle v1.2 (10 octobre 2026)

La v1.2 remplace « Mobile d'abord » par « Mobile et desktop à égalité » (constitution 1.2.0). Audit en lecture seule du code des specs 001 à 004 et 016. Les écarts sont repris par trois nouvelles specs (entrées dans `docs/specs-input/`).

| # | Écart constaté | Fichiers concernés | Spec |
|---|---|---|---|
| 1 | Aucun test de défilement horizontal, aucune largeur 360 / 1920 px | `web/e2e/`, `web/playwright.config.ts` | 019 |
| 2 | Projet Playwright desktop à 1280×800 (cible 1440) | `web/playwright.config.ts` | 019 |
| 3 | Lighthouse absent (mesure 004 faite à la main, profil desktop jamais mesuré) | `specs/004-page-accueil/tasks.md` (T066) | 019 |
| 4 | Site public sans e2e | `web/e2e/`, `web/projects/site` | 019 |
| 5 | T032 de la spec 016 jamais exécuté ; cas 1440 px, « Aller au contenu », pastille et bascule descendante non couverts | `web/e2e/navigation.spec.ts`, `specs/016-coque-backoffice/checklists/revues.md` | 019 |
| 6 | Écrans sans mise en page desktop : connexion, lien, mot de passe, paramètres, « Plus » | `web/projects/admin/src/app/pages/{login,link,password,settings,more}` | 017 |
| 7 | Recadrage tactile seul, pas de glisser-déposer ni clavier/souris | `web/projects/ui/src/lib` (media-picker, media-crop) | 017 |
| 8 | SC « depuis le téléphone » (002, 003) | `specs/002-…/spec.md`, `specs/003-…/spec.md` | 017 |
| 9 | Planches asymétriques : `BO-PC-Action` et `BO-PC-Message` absentes | `docs/design/sources/` | 017 |
| 10 | Pas de PWA : manifeste, service worker, icônes, `theme-color` | `web/projects/admin` | 018 |

Ordre conseillé : 019 (filet de sécurité), puis 017, puis 018. Les plans 001-004 et 016 portent désormais la ligne « II. Mobile et desktop à égalité » en ⚠️ jusqu'à la livraison de 017 et 019.
