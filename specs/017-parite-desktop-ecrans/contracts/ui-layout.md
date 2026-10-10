# Contrat — mise en page, glisser-déposer

## Points de rupture
| Format | Largeur | Mise en page |
|---|---|---|
| Mobile | < 1024 px | Planches `BO-Mobile-*`, sections repliables, « Enregistrer » collant, liste d'utilisateurs |
| Desktop | ≥ 1024 px | Planches `BO-PC-*`, deux colonnes, « Enregistrer » en en-tête, tableau |

## `bo-auth-shell`
- Entrée : aucune (contenu projeté). Sortie : aucune.
- Mobile : en-tête bleu (logo, « Backoffice du C.J.D », mention) puis contenu `max-w-md`.
- Desktop : grille `560 px | 1fr` ; panneau d'accroche à gauche (`start`), contenu 440 px centré ; en RTL le panneau passe à droite (propriétés logiques).
- Le titre `h1` de chaque page reste dans le contenu projeté (un seul `h1` par page).

## Paramètres
- `≥ lg` : `grid-cols-2` pour Dons / Contact / Association / Réseaux ; sections toujours ouvertes ; pas d'`aria-expanded` ; « Enregistrer » dans l'en-tête avec `form="form-settings"`.
- `< lg` : inchangé.

## Utilisateurs
- `≥ lg` : `<table>` avec colonnes Personne, Rôle, Connexion, Dernière activité, action ; pied de rôles sur trois colonnes.
- `< lg` : liste actuelle. Les deux balisages exposent les mêmes noms accessibles.

## Glisser-déposer (`ui-media-picker`)
- Événements : `dragenter`, `dragover` (survol, `preventDefault`), `dragleave`, `drop`.
- Sortie : même `output` que le choix par bouton ; aucun nouvel `input()` obligatoire.
- Refus : fichier non image, trop lourd, ou plusieurs fichiers → message existant ou « Un seul fichier à la fois : le premier est utilisé. »
- Accessibilité : la zone ne remplace jamais le bouton ; elle porte `aria-describedby` vers l'aide (« Glissez une image ici ou choisissez un fichier »).
