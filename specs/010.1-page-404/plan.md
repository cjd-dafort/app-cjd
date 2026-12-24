# Implementation Plan: Page introuvable (404)

**Branch**: `010.1-page-404` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

## Summary

Étendre le composant existant `cjd-not-found` (`web/projects/site`) aux planches `Site-404` et `Site-404-Desktop`, dans
la langue de l'URL. Rien côté API, base ou Caddy.

## Technical Context

**Language/Version**: TypeScript 6, Angular 22 (SSR, zoneless), Tailwind 4, Transloco.

**Primary Dependencies**: aucune nouvelle.

**Storage**: aucun.

**Testing**: Vitest (composant, résolveur, axe), Playwright `site-mobile` et `site-desktop` (code 404, textes, liens,
accessibilité, défilement).

**Constraints**: HTML complet rendu par le serveur ; CSP sans script en ligne ; propriétés logiques seulement.

## Constitution Check

I (bilingue) : deux dictionnaires, `lang`/`dir`. II (mobile et desktop) : un seul gabarit, classes `lg:`, E2E des deux
formats. V (rien d'inventé) : logo et nom viennent des paramètres et du dictionnaire. Aucune violation.

## Décisions

- **Code 404** : déjà posé par `RESPONSE_INIT` dans le composant ; conservé. Le cache de page ne garde que les 200
  (`page-cache.ts`) ; Caddy ne remplace que les 502/503/504 : la réponse du site passe telle quelle.
- **Langue** : la route `**` reçoit un résolveur qui lit le premier segment (`ar`, sinon français), applique `lang`/`dir`
  et charge le dictionnaire avant le rendu. Les pages actualité et transparence l'ont déjà fait.
- **Seconde langue** : clé `notFound.otherLanguageText` dans chaque dictionnaire (phrase de l'autre langue), comme
  `nav.languageOther` ; pas de second dictionnaire à charger.
- **En-tête** : propre à la page (planches), pas `cjd-site-header` (menu, langue, don absents des planches). Le composant
  reçoit `settings` (logo) : résolveur sur `**`, entrée passée par les deux pages hôtes.
- **Référencement** : `SeoService.applyPrivate` (titre, `noindex`, retrait du partage et du canonique).
- **Jeton** : `line-strong` (`#D5D0C2`, bordure du bouton secondaire) dans `tokens.css` et `docs/design/jetons.md`.

## Project Structure

```text
web/projects/site/src/app/pages/not-found/   not-found.ts, not-found.resolver.ts, not-found.spec.ts
web/projects/site/src/app/app.routes.ts      résolveurs de la route **
web/projects/site/src/i18n/{fr,ar}.json      bloc notFound
web/e2e/site.spec.ts                         scénarios US1
```

Pas de `data-model.md` ni de `contracts/` : aucune donnée ni interface nouvelle.
