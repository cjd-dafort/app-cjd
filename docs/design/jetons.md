# Jetons de design

Implémentation : `web/projects/ui/src/styles/tokens.css` (thème Tailwind 4). Utiliser les classes générées (`bg-nuit`, `text-or`, `font-titre`…), jamais de valeur en dur.

## Couleurs

| Jeton | Valeur | Usage |
|---|---|---|
| `nuit` | `#0A2A5E` | Fond de l'en-tête et de l'accroche, titres, boutons principaux du backoffice |
| `bleu` | `#1654A6` | Liens, icônes, accents |
| `or` | `#F5B400` | Bouton « Faire un don », mot mis en valeur, badges. Texte posé dessus : `nuit` |
| `blanc` | `#FFFFFF` | Fond des champs et des cartes, liseré de l'anneau de focus |
| `sable` | `#F4F2EC` | Fond de page |
| `encre` | `#0B1B33` | Texte courant |
| `gris` | `#475467` | Texte secondaire, aides |
| `bord` | `#E4E0D4` | Bordures de cartes |
| `champ` | `#7A7466` | Bordure des champs (contraste 3:1 sur blanc) |
| `ok` / `ok-fond` | `#067647` / `#ECFDF3` | Statut « Publié », « Complet » |
| `alerte` / `alerte-fond` | `#B54708` / `#FFFAEB` | « À confirmer », « AR incomplet » |
| `erreur` | `#B42318` | Erreurs, suppression |

Règle : jamais de texte or sur fond bleu (`bleu`) — contraste insuffisant. Or sur `nuit` uniquement en grande taille (titres, chiffres).

## Typographie

| Usage | Police | Graisses |
|---|---|---|
| Titres, grands chiffres | Bricolage Grotesque | 700, 800 |
| Texte, interface, arabe | Readex Pro | 400, 500, 600, 700 |

Polices auto-hébergées en sous-ensembles latin et arabe (`@fontsource/*` ou fichiers dans `public/fonts/`), `font-display: swap`.

## Formes et espacements

- Rayons : cartes 18 px, champs et boutons 12 px, pastilles 999 px.
- Zones tactiles : 44 px minimum (`min-h-11`). Champs : 46-48 px de haut.
- Marges latérales mobiles : 16 px ; largeur de référence mobile 390 px, desktop 1440 px.

## Mouvement

- Apparition au défilement : fondu + translation verticale de 16 à 28 px, ~600-750 ms, courbe `cubic-bezier(.16, 1, .3, 1)` (voir `sources/Main.dc.html`).
- Survols et états : 150-200 ms, `ease-out`.
- Compteurs du constat : 0 → valeur, animés à l'entrée dans l'écran.
- Tout est désactivé sous `prefers-reduced-motion: reduce`.

## Focus clavier

Anneau à deux tons : liseré `blanc` de 2 px puis trait `nuit` de 3 px, décalé de 2 px (`:focus-visible`, `ui/src/styles/tokens.css`). Il garde plus de 3:1 (WCAG 2.2, critère 1.4.11) sur le blanc, le sable et les fonds sombres. L'ancien anneau `or` seul ne faisait que 1,6:1 sur `sable` : ne pas le rétablir. Les maquettes ne définissent pas de focus ; ce choix est à valider visuellement sur le site public (SPEC 007).

