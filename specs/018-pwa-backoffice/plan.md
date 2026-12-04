# Implementation Plan: Backoffice installable (PWA)

**Branch**: `018-pwa-backoffice` | **Spec**: [spec.md](spec.md)

## Summary

Configurer `admin` comme PWA avec un manifeste, trois icônes, Angular Service Worker et une interface d’état hors ligne. Le worker couvre seulement l’index et les assets statiques ; les données réseau sont exclues.

## Technical Context

**Language/Version**: TypeScript 6, Angular 22, Node.js 24

**Primary Dependencies**: `@angular/service-worker` (Angular 22.2)

**Testing**: Vitest, Playwright, Lighthouse CI

**Target Platform**: Chrome Android, Safari iOS, Chrome desktop, Samsung Internet

## Constitution Check

- Mobile et desktop à égalité: l’état PWA ne change pas les mises en page existantes.
- Sécurité: aucune donnée API ou média n’entre dans le cache.
- Accessibilité: bannières avec `role=status`, boutons tactiles et texte explicite.
- Maquettes: couleurs limitées aux jetons bleu nuit et or.

## Project Structure

```text
web/projects/admin/public/
├── manifest.webmanifest
└── icons/
    ├── icon-192.png
    ├── icon-512.png
    └── icon-maskable-512.png
web/projects/admin/src/app/layout/
├── bo-shell.ts
└── pwa.service.ts
web/ngsw-config.json
infra/Caddyfile
```

## Cache Design

- Asset group `app`: index, favicon, manifeste, CSS et JavaScript locaux.
- Asset group `shell-assets`: icônes, PNG, SVG et polices locales.
- Navigation URLs excluent `/api/**` et `/media/**`.
- `dataGroups: []`: aucune réponse HTTP métier n’est mise en cache.

## PWA Update and Offline Behavior

- Le service worker est activé uniquement hors développement.
- Une mise à jour disponible affiche « Recharger » puis active la nouvelle version.
- Hors ligne, la coque reste visible et les données métier ne sont pas proposées.
- iOS reçoit une aide « Safari > Ajouter à l’écran d’accueil ».