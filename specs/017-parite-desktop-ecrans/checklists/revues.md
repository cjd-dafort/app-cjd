# Bilan des vérifications — SPEC 017 (en cours)

## US1 — Connexion (comparaison visuelle T011, 2026-10-10)

Captures Playwright de `/admin/login` à 1440 px et 390 px, comparées à `BO-PC-Connexion` (copie `docs/design/ecrans/`) et `BO-Mobile-Connexion` lue sur l'artifact.

| Élément | Desktop (1440 px) | Mobile (390 px) |
|---|---|---|
| Panneau d'accroche 560 px, décor, accroche, texte d'appui, mention de réservation | conforme | sans objet (en-tête bleu) |
| Formulaire 440 px centré | conforme | pleine largeur, conforme |
| Titre + phrase « Utilisez l'adresse e-mail… » | conforme | **ajoutée** (absente de la planche mobile) |
| Aide « Pas de mot de passe à retenir… » | conforme | **ajoutée** (absente de la planche mobile) |
| « Mot de passe oublié ? » sur la ligne de l'étiquette | conforme (test) | sous le champ, conforme |
| Marque | cercle « CJD » (logo absent du dépôt) | — |

### Écarts à faire valider (T031)
- **Libellé de bascule** : la planche desktop dit « Se connecter avec un mot de passe », la planche mobile « Utiliser un mot de passe » ; le code garde le libellé mobile aux deux formats (parcours existants et SC-005 : mêmes textes partout). À harmoniser dans l'artifact.
- **Phrase et aide** de la planche desktop appliquées aussi au mobile (égalité d'information, SC-005), alors que la planche mobile ne les montre pas.
- **Logo** : cercle « CJD » à la place du logo des planches (le logo se téléverse dans les paramètres, non lisible avant connexion).
- Polices de repli sur les captures : le navigateur de test n'a pas accès au réseau ; non liées au code.

### Non vérifié visuellement
- Page d'ouverture du lien (`link`) et « Mon mot de passe » : modifiées (classes) mais non capturées ; couvertes par les parcours `magic-link`, `invitation` et par axe, pas par une comparaison d'image.

## US2 — Paramètres et Utilisateurs (comparaison visuelle T017, 2026-10-10)

Captures Playwright à 1440 px et 390 px comparées à `BO-PC-Parametres` (copie `docs/design/ecrans/`) et `BO-Mobile-Parametres`.

| Élément | Desktop (1440 px) | Mobile (390 px) |
|---|---|---|
| En-tête : titre, pastille « N champs à compléter » sous le titre, « Enregistrer » à droite | conforme | titre + pastille, « Enregistrer » collant (inchangé) |
| Quatre cartes en deux colonnes, sections ouvertes | conforme | sections empilées et repliables (inchangé) |
| Paires côte à côte (téléphones, siège FR/AR, nom FR/AR, récépissé/date) | conforme | une colonne (inchangé) |
| Utilisateurs : tableau 5 colonnes, « Gérer », rappel des rôles | conforme (page séparée) | liste en accordéon (inchangé) |
| Mon mot de passe : carte centrée | conforme (pas de planche) | inchangé |

### Écarts à faire valider
- **Utilisateurs** : page séparée (`/settings/users`) au lieu d'une section de Paramètres (`#utilisateurs`), voir `research.md` R-04.
- **Ordre des cartes** : le code garde « Réseaux et notifications » avant « Association » (ordre de la maquette mobile, test existant) ; la planche desktop met « Association » avant « Réseaux ».
- **Logo** : champ fichier (spec 002) alors que la planche montre l'image et « Remplacer ».
- **Étiquettes de rôle** : « Admin » / « Éditeur » (liste mobile existante) ; la planche desktop dit « Administrateur ». Rappel des rôles : trois lignes comme la planche v1.2 (la copie locale n'en avait que deux).
- **Champs vides** : la planche affiche les champs renseignés avec des données de démonstration (non reprises) et une icône d'avertissement devant « Vide : … » (non reprise).

### Hors périmètre, constaté
- Menu latéral (spec 016) : la pastille « 15 à compléter » de « Paramètres du site » est rognée à 264 px quand l'entrée est active.

## Exécutions
- `ng test admin` : 208 tests verts ; `ng test ui` : 106 verts.
- `playwright test magic-link invitation navigation` : 20 réussis, 6 ignorés (par format).
