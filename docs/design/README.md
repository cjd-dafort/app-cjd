# Maquettes et design

## Maquette vivante (source de vérité visuelle)

**https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4** — artifact Claude Design « Landing page C.J.D. », deux pages : *Landing page* et *Backoffice*.

Claude Code peut la lire **sans MCP** : l'outil Artifact est intégré à Claude Code quand la session est connectée au compte claude.ai propriétaire.

1. Dans Claude Code : `/login` avec le compte claude.ai qui possède l'artifact (pas une clé API).
2. Donner l'URL à Claude, ou taper `/artifacts`, sélectionner l'artifact et appuyer sur Entrée pour l'attacher à la session.
3. Exemple : « Lis l'écran *BO PC · Actions* de la maquette et compare-le à `web/projects/admin/src/app/actions/` ».

Conditions : forfait Pro, Max, Team ou Enterprise ; Claude Code CLI ou application de bureau récente ; pas de session par clé API, Bedrock ou Vertex. Sinon, utiliser les copies ci-dessous.

> **L'artifact distant fait foi** (règle de `.claude/rules/maquette-design.md`). Les copies ci-dessous sont un secours : sources
> synchronisées le 15 décembre 2026 sur la version `1797367845-5e87` (105 planches). Les captures de `ecrans/` datent du 8 octobre et
> ne couvrent pas encore les planches du module Finances (BO Caisse, Cotisations, Opération, Validation, Rapports PC,
> Site-Transparence), dont seules les sources sont copiées.

## Copies locales (secours)

- `ecrans/` : captures de chaque écran (rendues le 8 octobre 2026). Mobiles en résolution ×2.
- `sources/` : code des maquettes (`.dc.html`). Lisibles comme du HTML : textes exacts, structure, styles. Ne s'exécutent pas hors de claude.ai (moteur de rendu non inclus).
- `images/` : photos et logos utilisés par les maquettes (référencés `/_blob/<id>` dans les sources).
- `jetons.md` : couleurs, typographies, rayons, règles d'usage. Implémentés dans `web/projects/ui/src/styles/tokens.css`.

Si la maquette vivante change, régénérer les captures (demander à Claude : « mets à jour docs/design depuis l'artifact »).

## Écrans

| Écran | Taille | Spec | Capture | Source |
|---|---|---|---|---|
| Mobile · Français | 390 × 8000 | SPEC 008 | [`ecrans/Main.jpg`](ecrans/Main.jpg) | [`sources/Main.dc.html`](sources/Main.dc.html) |
| Mobile · العربية | 390 × 8000 | SPEC 008 | [`ecrans/Mobile-AR.jpg`](ecrans/Mobile-AR.jpg) | [`sources/Mobile-AR.dc.html`](sources/Mobile-AR.dc.html) |
| Desktop · Français | 1440 × 5900 | SPEC 008 | [`ecrans/Desktop.jpg`](ecrans/Desktop.jpg) | [`sources/Desktop.dc.html`](sources/Desktop.dc.html) |
| Desktop · العربية | 1440 × 5900 | SPEC 008 | [`ecrans/Desktop-AR.jpg`](ecrans/Desktop-AR.jpg) | [`sources/Desktop-AR.dc.html`](sources/Desktop-AR.dc.html) |
| BO mobile · Accueil | 390 × 844 | SPEC 011 | [`ecrans/BO-Mobile-Accueil.jpg`](ecrans/BO-Mobile-Accueil.jpg) | [`sources/BO-Mobile-Accueil.dc.html`](sources/BO-Mobile-Accueil.dc.html) |
| BO mobile · Modifier une action | 390 × 1560 | SPEC 006 | [`ecrans/BO-Mobile-Action.jpg`](ecrans/BO-Mobile-Action.jpg) | [`sources/BO-Mobile-Action.dc.html`](sources/BO-Mobile-Action.dc.html) |
| BO mobile · Messages | 390 × 844 | SPEC 009 | [`ecrans/BO-Mobile-Messages.jpg`](ecrans/BO-Mobile-Messages.jpg) | [`sources/BO-Mobile-Messages.dc.html`](sources/BO-Mobile-Messages.dc.html) |
| BO mobile · Détail d'un message | 390 × 844 | SPEC 009 | [`ecrans/BO-Mobile-Message.jpg`](ecrans/BO-Mobile-Message.jpg) | [`sources/BO-Mobile-Message.dc.html`](sources/BO-Mobile-Message.dc.html) |
| BO mobile · Connexion | 390 × 844 | SPEC 001 | [`ecrans/BO-Mobile-Connexion.jpg`](ecrans/BO-Mobile-Connexion.jpg) | [`sources/BO-Mobile-Connexion.dc.html`](sources/BO-Mobile-Connexion.dc.html) |
| BO mobile · Plus | 390 × 844 | SPEC 011 | [`ecrans/BO-Mobile-Plus.jpg`](ecrans/BO-Mobile-Plus.jpg) | [`sources/BO-Mobile-Plus.dc.html`](sources/BO-Mobile-Plus.dc.html) |
| BO mobile · Page d'accueil | 390 × 1250 | SPEC 004 | [`ecrans/BO-Mobile-Page.jpg`](ecrans/BO-Mobile-Page.jpg) | [`sources/BO-Mobile-Page.dc.html`](sources/BO-Mobile-Page.dc.html) |
| BO mobile · Constat et résultats | 390 × 1450 | SPEC 005 | [`ecrans/BO-Mobile-Constat.jpg`](ecrans/BO-Mobile-Constat.jpg) | [`sources/BO-Mobile-Constat.dc.html`](sources/BO-Mobile-Constat.dc.html) |
| BO mobile · Actualité | 390 × 1520 | SPEC 010 | [`ecrans/BO-Mobile-Actualite.jpg`](ecrans/BO-Mobile-Actualite.jpg) | [`sources/BO-Mobile-Actualite.dc.html`](sources/BO-Mobile-Actualite.dc.html) |
| BO mobile · Bureau et partenaires | 390 × 1000 | SPEC 007 | [`ecrans/BO-Mobile-Bureau.jpg`](ecrans/BO-Mobile-Bureau.jpg) | [`sources/BO-Mobile-Bureau.dc.html`](sources/BO-Mobile-Bureau.dc.html) |
| BO mobile · Paramètres et utilisateurs | 390 × 1960 | SPEC 001, 002 | [`ecrans/BO-Mobile-Parametres.jpg`](ecrans/BO-Mobile-Parametres.jpg) | [`sources/BO-Mobile-Parametres.dc.html`](sources/BO-Mobile-Parametres.dc.html) |
| BO PC · Tableau de bord | 1440 × 960 | SPEC 011 | [`ecrans/BO-PC-Accueil.jpg`](ecrans/BO-PC-Accueil.jpg) | [`sources/BO-PC-Accueil.dc.html`](sources/BO-PC-Accueil.dc.html) |
| BO PC · Actions (édition FR / AR) | 1440 × 1080 | SPEC 006 | [`ecrans/BO-PC-Actions.jpg`](ecrans/BO-PC-Actions.jpg) | [`sources/BO-PC-Actions.dc.html`](sources/BO-PC-Actions.dc.html) |
| BO PC · Messages | 1440 × 960 | SPEC 009 | [`ecrans/BO-PC-Messages.jpg`](ecrans/BO-PC-Messages.jpg) | [`sources/BO-PC-Messages.dc.html`](sources/BO-PC-Messages.dc.html) |
| BO PC · Page d'accueil | 1440 × 1000 | SPEC 004 | [`ecrans/BO-PC-Page.jpg`](ecrans/BO-PC-Page.jpg) | [`sources/BO-PC-Page.dc.html`](sources/BO-PC-Page.dc.html) |
| BO PC · Constat et résultats | 1440 × 1000 | SPEC 005 | [`ecrans/BO-PC-Constat.jpg`](ecrans/BO-PC-Constat.jpg) | [`sources/BO-PC-Constat.dc.html`](sources/BO-PC-Constat.dc.html) |
| BO PC · Actualités | 1440 × 1150 | SPEC 010 | [`ecrans/BO-PC-Actualites.jpg`](ecrans/BO-PC-Actualites.jpg) | [`sources/BO-PC-Actualites.dc.html`](sources/BO-PC-Actualites.dc.html) |
| BO PC · Bureau et partenaires | 1440 × 1150 | SPEC 007 | [`ecrans/BO-PC-Bureau.jpg`](ecrans/BO-PC-Bureau.jpg) | [`sources/BO-PC-Bureau.dc.html`](sources/BO-PC-Bureau.dc.html) |
| BO PC · Paramètres et utilisateurs | 1440 × 1450 | SPEC 001, 002 | [`ecrans/BO-PC-Parametres.jpg`](ecrans/BO-PC-Parametres.jpg) | [`sources/BO-PC-Parametres.dc.html`](sources/BO-PC-Parametres.dc.html) |
| BO PC · Connexion | 1440 × 900 | SPEC 001 | [`ecrans/BO-PC-Connexion.jpg`](ecrans/BO-PC-Connexion.jpg) | [`sources/BO-PC-Connexion.dc.html`](sources/BO-PC-Connexion.dc.html) |
| Composant · Menu latéral PC | 264 × 960 | SPEC 011 (navigation) | [`ecrans/BoSidebar.jpg`](ecrans/BoSidebar.jpg) | [`sources/BoSidebar.dc.html`](sources/BoSidebar.dc.html) |
| Composant · Barre d'onglets mobile | 390 × 76 | SPEC 011 (navigation) | [`ecrans/BoTabbar.jpg`](ecrans/BoTabbar.jpg) | [`sources/BoTabbar.dc.html`](sources/BoTabbar.dc.html) |

### Planches Finances (sources seulement, SPEC 013 à 015)

| Écran | Source |
|---|---|
| BO mobile · Caisse | [`sources/BO-Mobile-Caisse.dc.html`](sources/BO-Mobile-Caisse.dc.html) |
| BO mobile · Nouvelle opération | [`sources/BO-Mobile-Operation.dc.html`](sources/BO-Mobile-Operation.dc.html) |
| BO mobile · Dépense à valider | [`sources/BO-Mobile-Validation.dc.html`](sources/BO-Mobile-Validation.dc.html) |
| BO mobile · Cotisations | [`sources/BO-Mobile-Cotisations.dc.html`](sources/BO-Mobile-Cotisations.dc.html) |
| BO PC · Caisse | [`sources/BO-PC-Caisse.dc.html`](sources/BO-PC-Caisse.dc.html) |
| BO PC · Cotisations | [`sources/BO-PC-Cotisations.dc.html`](sources/BO-PC-Cotisations.dc.html) |
| BO PC · Rapports | [`sources/BO-PC-Rapports.dc.html`](sources/BO-PC-Rapports.dc.html) |
| Site · Transparence | [`sources/Site-Transparence.dc.html`](sources/Site-Transparence.dc.html) |

## Images

| Fichier | Usage |
|---|---|
| `images/c54a1623fd00f8937393da0fcde66ed8.png` | Logo du club |
| `images/c9b11789dc852735b1c882bb8963ac3d.png`, `9a448363430fe25f788828394fb8ff07.png`, `4421a458514ffaa740793f8b2b78c5a6.png` | Logos partenaires (AJDD, UDDS, UJDG) |
| Autres `.jpg` | Photos des actions, de l'accroche et portraits du bureau |

Ces photos sont celles de l'association : elles servent de **données de démonstration** (migration `R__demo.sql` en profil `dev`), pas de contenu figé dans le code.

## Parité mobile / desktop (spec 017, constat du 2026-10-10)

La spec fonctionnelle v1.2 demande, pour chaque écran, une planche mobile (390 px) **et** une planche desktop (1440 px).

| Écran | Mobile | Desktop | État |
|---|---|---|---|
| Connexion | `BO-Mobile-Connexion` | `BO-PC-Connexion` | complet |
| Paramètres et utilisateurs | `BO-Mobile-Parametres` | `BO-PC-Parametres` | complet |
| Page d'accueil (accroche) | `BO-Mobile-Page` | `BO-PC-Page` | complet |
| Constat, Bureau, Actualités, Messages, Accueil | `BO-Mobile-*` | `BO-PC-*` | complet |
| Actions (liste) | — | `BO-PC-Actions` | planche mobile de la liste absente (détail : `BO-Mobile-Action`) |
| **Modifier une action** | `BO-Mobile-Action` | **`BO-PC-Action` absente** | à concevoir (spec 006) |
| **Détail d'un message** | `BO-Mobile-Message` | **`BO-PC-Message` absente** | à concevoir (spec 009) |
| Lien magique, invitation, mot de passe | — | — | aucune planche propre ; reprennent `BO-PC-Connexion` (à valider) |
| Caisse, Opération, Validation, Cotisations, Rapports | `BO-Mobile-*` | `BO-PC-*` | présentes dans l'artifact ; **captures et sources à resynchroniser** dans `docs/design/` (copie en retard) |

Demande de conception : `docs/specs-input/017-parite-desktop-ecrans/planches-a-concevoir.md`.
