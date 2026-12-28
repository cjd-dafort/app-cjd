# Jetons de design

Noms des jetons en anglais (ADR-0008) ; les noms français de la maquette sont rappelés entre parenthèses.

Implémentation : `web/projects/ui/src/styles/tokens.css` (thème Tailwind 4). Utiliser les classes générées (`bg-navy`, `text-gold`, `font-heading`…), jamais de valeur en dur.

## Couleurs

| Jeton | Valeur | Usage |
|---|---|---|
| `navy` (nuit) | `#0A2A5E` | Fond de l'en-tête et de l'accroche, titres, boutons principaux du backoffice |
| `blue` (bleu) | `#1654A6` | Liens, icônes, accents |
| `gold` (or) | `#F5B400` | Bouton « Faire un don », mot mis en valeur, badges. Texte posé dessus : `navy` |
| `white` (blanc) | `#FFFFFF` | Fond des champs et des cartes, liseré de l'anneau de focus |
| `sand` (sable) | `#F4F2EC` | Fond de page |
| `ink` (encre) | `#0B1B33` | Texte courant |
| `gray` (gris) | `#475467` | Texte secondaire, aides |
| `line` (bord) | `#E4E0D4` | Bordures de cartes |
| `line-strong` | `#D5D0C2` | Bordure d'un bouton secondaire (`Site-404`, `Site-404-Desktop`) |
| `share-track` | `#E2DDCF` | Piste des barres « part du total » (`BO-PC-Transparence`), décorative |
| `field` (champ) | `#7A7466` | Bordure des champs (contraste 3:1 sur blanc) |
| `success` / `success-bg` (ok) | `#067647` / `#ECFDF3` | Statut « Publié », « Complet » |
| `warning` / `warning-bg` (alerte) | `#B54708` / `#FFFAEB` | « À confirmer », « AR incomplet » |
| `warning-dot` / `warning-field` | `#F79009` / `#FFFCF5` | Pastille « traduction incomplète » (doublée d'un texte), fond d'un champ arabe vide (`BO-*-Action`) ; la bordure de ce champ reste `warning` (contraste 3:1) |
| `gold-soft` / `gold-ink` | `#FFF4CC` / `#7A5A00` | Pastille de rôle « Trésorier » (`BO-*-Utilisateurs`) |
| `track` | `#E7E3D6` | Piste des onglets et sélecteurs segmentés, onglet actif en blanc (`BO-*-Utilisateurs`) |
| `success-ink` | `#054F31` | Texte d'un message de succès sur `success-bg` (`BO-*-Utilisateurs`) |
| `warning-ink` | `#7A2E0E` | Texte d'une note d'avertissement sur `warning-bg` (`BO-*-Utilisateurs`) |
| `error` (erreur) | `#B42318` | Erreurs, suppression |
| `neutral-bg` | `#EEF0F3` | Pastille « Exempté », piste de la jauge d'encaissement (BO · Cotisations) |
| `neutral` | `#344054` | Texte des pastilles neutres (9,6:1 sur `neutral-bg`) |
| `warning-line` | `#F7C97A` | Bordure d'une case « Partiel » de la grille des cotisations |
| `muted` | `#667085` | Point d'une case « À venir » ; la maquette dit `#98A2B3`, assombri pour atteindre 3:1 (WCAG 1.4.11) |
| `expense` | `#C98700` | Barres et pastilles des dépenses (BO-Rapports, Site-Transparence), toujours doublées d’un libellé |
| `axis` | `#C9C3B3` | Ligne de base des graphiques (BO-Rapports) ; élément décoratif |
| `gauge` | `#EAE6DA` | Piste de la grande jauge d’une subvention (BO-*-Subvention) ; toujours doublée d’un texte |
| `chat` | `#EFEAE2` | Fond de la conversation WhatsApp (BO-*-Relance) |
| `chat-bubble` | `#E7F7E1` | Bulle du message à relire, texte `ink` (BO-*-Relance) |
| `plum` | `#B0466E` | 2ᵉ part de la barre empilée des ressources (Site-Transparence) ; toujours doublée d’une légende chiffrée |
| `button-line` | `#CFC9BA` | Bordure des boutons d’une liste (BO-PC-Caisse) ; le libellé porte le sens |
| `field-line` | `#8A8474` | Bordure des champs d’une liste (BO-PC-Caisse), 3,7:1 sur blanc |
| `table-head` | `#F7F5EF` | Fond des titres de colonnes d’une liste (BO-PC-Caisse) |
| `row-hover` | `#FAF9F5` | Survol d’une ligne de liste (BO-PC-Caisse) |
| `gold-hover` | `#E5A800` | Survol du bouton principal doré (BO-PC-Caisse) |
| `paper` | `#FBFAF6` | Verso de la carte de membre (Carte-Membre, SPEC 021) |

Règle : jamais de texte or sur fond bleu (`blue`) — contraste insuffisant. Or (`gold`) sur `navy` uniquement en grande taille (titres, chiffres).

## Typographie

| Usage | Police | Graisses |
|---|---|---|
| Titres, grands chiffres (`font-heading`) | Bricolage Grotesque | 700, 800 |
| Texte, interface, arabe (`font-body`) | Readex Pro | 400, 500, 600, 700 |

Polices auto-hébergées en sous-ensembles latin et arabe (`@fontsource/*` ou fichiers dans `public/fonts/`), `font-display: swap`.
Backoffice : mêmes fichiers que le site, demandés après le premier affichage (`admin/src/app/fonts/`) pour tenir le budget LCP.

## Formes et espacements

- Rayons : cartes 18 px (`rounded-card`), champs et boutons 12 px (`rounded-field`), pastilles 999 px.
- Zones tactiles : 44 px minimum (`min-h-11`). Champs : 46-48 px de haut.
- Marges latérales mobiles : 16 px ; largeur de référence mobile 390 px, desktop 1440 px.

## Mouvement

- Apparition au défilement : fondu + translation verticale de 16 à 28 px, ~600-750 ms, courbe `cubic-bezier(.16, 1, .3, 1)` (voir `sources/Main.dc.html`).
- Survols et états : 150-200 ms, `ease-out`.
- Compteurs du constat : 0 → valeur, animés à l'entrée dans l'écran.
- Tout est désactivé sous `prefers-reduced-motion: reduce`.

## Focus clavier

Anneau à deux tons : liseré `blanc` de 2 px puis trait `nuit` de 3 px, décalé de 2 px (`:focus-visible`, `ui/src/styles/tokens.css`). Il garde plus de 3:1 (WCAG 2.2, critère 1.4.11) sur le blanc, le sable et les fonds sombres. L'ancien anneau `or` seul ne faisait que 1,6:1 sur `sable` : ne pas le rétablir. Les maquettes ne définissent pas de focus ; ce choix est à valider visuellement sur le site public (SPEC 007).

