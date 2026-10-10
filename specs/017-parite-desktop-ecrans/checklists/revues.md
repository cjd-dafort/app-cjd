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

## Exécutions
- `ng test admin` : 197 tests verts ; `ng test ui` : 106 verts.
- `playwright test magic-link invitation navigation` : 20 réussis, 6 ignorés (par format).
