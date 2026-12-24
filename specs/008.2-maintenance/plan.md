# Implementation Plan: Page « Site en maintenance »

**Branch**: `008.2-maintenance` | **Spec**: [spec.md](spec.md) | **Date**: 2026-12-24

## Summary

Étendre l'existant (SPEC 012, R-07) : mettre la page statique aux planches, y ajouter le numéro WhatsApp lu à la
construction, faire servir cette page par Caddy pour le 503 du site, aligner le composant du site.

## Technical Context

HTML/CSS statique généré par Node ; Caddy 2.10 ; Angular 22 (site) ; aucune dépendance ajoutée ; `api/` inchangé
(lecture de `GET /api/public/settings`, existant). Tests : Vitest, Playwright mobile + desktop, Lighthouse, Caddy réel.

## Constitution Check

I bilingue ✅ (une page, deux blocs, textes des dictionnaires) · II mobile/desktop ✅ (deux planches, Playwright,
Lighthouse ; lève la dérogation de la SPEC 012) · III sobre ✅ (logo réduit à 88 px, aucune requête) · IV ✅ (axe,
contraste) · V ✅ (`[À CONFIRMER]`) · VII ✅ (numéro = 8 chiffres vérifiés, valeurs échappées, donnée publique) ·
X ✅ (deux écarts notés dans la spec).

## Structure

- `web/scripts/build-maintenance.mjs`, `web/maintenance/{index.template.html,logo.png}` : page aux planches.
- `web/projects/site/src/i18n/{fr,ar}.json` : `maintenance.{title,message,whatsapp}`.
- `web/projects/site/src/app/components/maintenance/` : même contenu.
- `web/projects/site/src/app/app.routes.ts` : le serveur charge aussi l'autre langue avant de rendre l'accueil, sinon le
  composant bilingue sortirait sans textes.
- `infra/routes.caddy` : `handle_response` du 503 du site vers `handle_errors`.
- `web/projects/site/public/logo-club.png` : logo pour le composant du site.
- `web/scripts/maintenance-phone.mjs` : lecture du numéro (`https:` seul, `data:` pour les tests ; redirection refusée ;
  journaux sans adresse ni message d'erreur).
- Hors périmètre tant que non approuvé : `web/Dockerfile` et `.github/workflows/release.yml` (spec, « Points ouverts »).

## Décisions

- Numéro : `build-maintenance.mjs` le lit à `CJD_SETTINGS_URL` quand la variable est donnée. Écarté : un numéro en
  variable d'environnement (deuxième source à tenir à jour, contraire au plan-input) ; une substitution par Caddy à
  l'exécution (contraire au plan-input).
- Images de production et de recette : variable non fournie → `[À CONFIRMER]`.
