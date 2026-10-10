# Implementation Plan: Parité desktop des écrans livrés

**Branch**: `017-parite-desktop-ecrans` | **Date**: 2026-10-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/017-parite-desktop-ecrans/spec.md` ; entrées : §9 de la spec technique, `docs/specs-input/017-parite-desktop-ecrans/plan-input.md`. Planches lues sur l'artifact distant le 2026-10-10 : `BO-PC-Connexion`, `BO-PC-Parametres`, `BO-Mobile-Connexion`.

## Summary

Donner une mise en page desktop (≥ 1024 px, planches 1440 px) aux écrans livrés qui n'en ont pas, **sans changer leur logique** :
(1) un composant de mise en page `bo-auth-shell` (panneau d'accroche + formulaire) partagé par la connexion et la page de lien magique (invitation comprise) ; « Mon mot de passe », page protégée de la coque, reçoit une carte centrée avec en-tête de page ;
(2) l'écran Paramètres passe en deux colonnes de cartes à partir de `lg`, sections repliables seulement sous `lg`, « Enregistrer » dans l'en-tête ;
(3) l'écran Utilisateurs affiche un tableau à partir de `lg` et la liste actuelle en dessous ;
(4) le sélecteur de média reçoit le **glisser-déposer** (seule fonction réellement absente) ;
(5) le recadrage, déjà utilisable à la souris et au clavier, reçoit des **tests** qui le prouvent ;
(6) la traçabilité des planches `BO-PC-Action` et `BO-PC-Message` (demande de conception) est tenue.
Aucun changement d'API, de base ni de dépendance. Décisions et alternatives : [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6 (Node.js ≥ 24.15) ; aucune modification Java.

**Primary Dependencies**: Angular 22 (standalone, signals, zoneless), Tailwind CSS 4 (jetons de `ui`), Angular CDK déjà présent. **Aucune dépendance ajoutée.**

**Storage**: N/A (aucune donnée nouvelle).

**Testing**: Vitest (composants : mise en page par classes, glisser-déposer, tableau utilisateurs) ; axe-core à 390 px et 1440 px ; Playwright déjà en deux formats (spec 019) : parcours de connexion, paramètres, invitation et média rejoués, comparaison aux planches à l'œil et par `revue-a11y-rtl`. Le balayage de largeurs de la 019 reste le filet de non-régression.

**Target Platform**: navigateurs mobiles et de bureau récents ; SPA servie sous `/admin/`.

**Project Type**: web — monorepo ; cette spec ne touche que `web/` (et la documentation de traçabilité).

**Performance Goals**: aucune requête ajoutée ; bascule 1024 px en CSS pur (`lg:`), aucun JavaScript de mise en page.

**Constraints**: WCAG 2.2 AA ; zones tactiles ≥ 44 px sur mobile ; propriétés CSS logiques (RTL) ; couleurs par jetons ; `prefers-reduced-motion` ; textes identiques mobile/desktop ; données de démonstration des planches jamais reprises.

**Scale/Scope**: 1 composant de mise en page (`admin/layout`), 4 pages adaptées (login, link, password, settings) + users, 1 composant `ui` modifié (media-picker), tests associés.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Backoffice en français seul (spec technique §9.2) ; champs arabes des planches (`dir="rtl"`, `lang="ar"`) conservés ; aucune chaîne n'entre dans `site`. |
| II. Mobile et desktop à égalité | ⚠️ | Objet de la spec : planches mobile **et** desktop lues, bascule à 1024 px, mêmes textes dans les deux formats, parcours dans les deux formats (spec 019). Écart à la règle « chaque écran livré a ses deux maquettes » : pas de planche desktop pour lien magique, invitation, mot de passe ni média ; justifié et à valider ci-dessous (Complexity Tracking). |
| III. Sobre en données | ✅ | Aucune dépendance, aucun JavaScript supplémentaire de mise en page. |
| IV. Accessible (WCAG 2.2 AA) | ✅ | Ordre de tabulation = ordre visuel, tableau avec en-têtes de colonne, glisser-déposer avec alternative au bouton, recadrage clavier (2.5.7), axe à 390 et 1440 px. |
| V. Rien d'inventé | ✅ | Noms, e-mails et téléphones des planches non repris ; repères `[À CONFIRMER]`. |
| VI. Le bureau garde la main | ✅ | Sans objet (aucune publication). |
| VII. Sécurité par défaut | ✅ | Aucun nouveau point d'entrée ; le glisser-déposer applique les mêmes contrôles (type, poids) que le bouton ; contrôle serveur inchangé. |
| VIII. Simple à exploiter | ✅ | Aucun service ni variable nouvelle. |
| IX. Testé avant d'être livré | ✅ | Chaque scénario d'acceptation → un test (table dans `quickstart.md`), dans les deux formats. |
| X. Fidèle aux maquettes | ✅ | Planches desktop lues sur l'artifact distant ; écarts listés dans `research.md` (R-03, R-04). |
| Règle : identifiants en anglais (ADR-0008) | ✅ | `bo-auth-shell`, `dropzone`, classes et clés en anglais ; libellés en français. |
| Règle : composant réutilisable | ✅ | `bo-auth-shell` partagé par 4 écrans ; aucun motif dupliqué. |
| Règle : CSS physique interdite | ✅ | `ms-*`, `me-*`, `text-start`, `start-*`. |
| Règle : dépendance front justifiée | ✅ | Aucune. |

Re-évaluation après conception : aucun écart nouveau.

## Project Structure

### Documentation (this feature)

```text
specs/017-parite-desktop-ecrans/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── ui-layout.md        # points de rupture, structure des écrans, contrat du glisser-déposer
├── checklists/requirements.md
└── tasks.md                # /speckit-tasks
```

### Source Code (repository root)

```text
web/projects/
├── admin/src/app/
│   ├── layout/
│   │   └── bo-auth-shell.ts            # NOUVEAU : panneau d'accroche (desktop) + zone de formulaire
│   └── pages/
│       ├── login/login.html|ts         # utilise bo-auth-shell
│       ├── link/link.html|ts           # idem
│       ├── password/password.html|ts   # carte centrée à ≥ lg (reste dans la coque)
│       └── settings/
│           ├── settings.html|ts        # cartes en 2 colonnes ≥ lg, en-tête avec « Enregistrer »
│           └── users/users.html|ts     # tableau ≥ lg, liste < lg
└── ui/src/lib/media-picker/            # glisser-déposer (zone, survol, refus)
docs/design/ , docs/reference/specification-fonctionnelle-cjd.md   # traçabilité BO-PC-Action / BO-PC-Message
```

**Structure Decision**: la mise en page des écrans d'authentification devient un composant `bo-` de `admin/layout` (jamais dans `ui` : il porte du texte et une marque propres au backoffice) ; le glisser-déposer reste dans `ui-media-picker` (composant présentationnel existant).

## Complexity Tracking

| Écart | Pourquoi c'est nécessaire | Alternative écartée | Validation |
|---|---|---|---|
| Écrans lien magique et invitation (hors coque) sans planche propre : mise en page reprise de `BO-PC-Connexion` ; « Mon mot de passe » (dans la coque) : carte centrée | Ces écrans sont des états du parcours de connexion ou des pages protégées ; leur donner une autre mise en page romprait la cohérence. Ils existent déjà et la v1.2 interdit de les laisser en colonne mobile étirée. | Attendre trois planches dédiées (bloque la parité sans bénéfice) | **À obtenir** de la personne qui tient l'artifact avant la fusion ; sinon planches à publier avant l'implémentation de T008 et T009 |
| Sélecteur de média et recadrage : aucune planche desktop propre | Ce sont des composants intégrés à des écrans qui, eux, ont leurs planches ; seule l'interaction change | Planche dédiée (sans objet : pas de mise en page propre) | Idem |

## Ajout en cours de route : CSS du site public
`web/projects/site/src/styles.css` : `@source not "../../admin";`. Tailwind scannait aussi les sources du backoffice, ce qui gonflait le CSS du site (30 → 18,8 Ko) et a fait passer le LCP mobile au-dessus de 2,5 s après US1 et US2. Voir `research.md` (T029).
