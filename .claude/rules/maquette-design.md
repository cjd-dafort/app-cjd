---
paths:
  - "web/**"
  - "docs/design/**"
---
# Maquette, jetons de design et composants

## La maquette fait foi

- Maquette vivante (source primaire) : https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4. Avant tout travail
  d'écran, lire la ou les planches avec les outils d'artifact (`list_files`, puis `read_file` de
  `project/<Planche>.dc.html`).
- `docs/design/` = jetons et copie de secours, possiblement en retard : ne coder depuis elle que si l'artifact est
  illisible, et le signaler.
- Ne jamais modifier l'artifact sans demande explicite.

## Jetons

- Couleurs et polices : uniquement les jetons (`bg-navy`, `text-gold`, `font-heading`…) **(hook : hex-color)** ;
  exemptés : `ui/src/styles/tokens.css`, blocs `@theme`, SVG, page de maintenance, tests.
- Un hex de la maquette sans jeton → ajouter le jeton dans `tokens.css` **et** `docs/design/jetons.md`.

## Composants réutilisables

- Tout motif présent sur deux écrans de la maquette (ou déjà deux fois dans le code) devient un composant de
  `web/projects/ui` ; vérifier `ui/src/public-api.ts` avant d'en créer un ; ne pas dupliquer des classes Tailwind
  d'un écran à l'autre.
- Trois niveaux : `projects/ui` (préfixe `ui-`, purement présentationnels : pas d'`HttpClient`, pas de service
  métier, `input()` / `output()`, projection de contenu, `OnPush`) ; `admin/src/app/layout/` et
  `admin/src/app/shared/` (préfixe `bo-`) ; `site/src/app/components/` (préfixe `cjd-`).
- Chaque composant `ui` : export dans `public-api.ts`, test Vitest, test axe (`ui/src/lib/testing/axe.ts`).

## Intégrer une planche

1. Lire la planche distante.
2. Repérer les composants existants, créer ceux qui manquent dans `ui`.
3. Convertir chaque hex en jeton.
4. Convertir `left` / `right` / `margin-left` de la maquette en propriétés logiques (voir `bilingue-rtl.md`) ;
   zones tactiles ≥ 44 px même si la maquette dessine moins.
