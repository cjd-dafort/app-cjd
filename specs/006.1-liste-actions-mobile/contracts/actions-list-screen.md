# Contrat d'écran : liste des actions (`/admin/actions`)

L'API n'est pas modifiée : contrat de `specs/006-actions/contracts/actions-api.yaml` (`GET /api/admin/actions`,
rôles ADMIN et EDITOR ; 401 sans session, 403 pour les autres rôles).

Ce contrat fixe les repères stables utilisés par les tests (identifiants existants conservés).

| Repère | Élément | Règle |
|---|---|---|
| `#actions-heading` | titre « Actions » (h1) | présent dans les deux formats |
| `#button-new-action` | lien « Nouvelle » → `/actions/new` | même libellé mobile et desktop ; zone ≥ 44 px |
| `[role=tablist][aria-label="Année scolaire"]` | segments `#actions-year-<début>` | libellé « AAAA-AAAA · n » ; `aria-selected="true"` sur l'année affichée ; 3 colonnes au plus, puis à la ligne |
| `#actions-search`, `#actions-status` | recherche, filtre de statut | sous l'en-tête ; n'affectent pas les compteurs |
| `#actions-panel` | panneau de l'année (`role=tabpanel`) | contient la liste ou `#actions-empty` |
| `#action-<id>` | lien d'une ligne → `/actions/<id>` | texte : titre, statut, « Mise en avant » éventuelle, « AR incomplet » éventuelle, ligne « modifié par » ; `aria-current="page"` si ouverte |
| `#action-<id>-up`, `#action-<id>-down` | boutons Monter / Descendre | hors du lien ; absents si filtre actif ou une seule action |
| `#actions-hint` | aide sous la carte (mobile) | liste réordonnable : « Le site affiche les actions publiées de l'année choisie. Touchez une action pour la modifier, les flèches pour changer son ordre. » ; sinon (filtre actif, une seule action) : « Le site affiche les actions publiées de l'année choisie. Touchez une action pour la modifier. » |
| `#actions-empty` | liste vide | « Aucune action pour cette année. » ou « Aucune action ne correspond. » |
| `[role=alert]` | erreur de chargement | message d'erreur, aucune ligne affichée |

Comportement :

- Au téléphone (< 1024 px) : en-tête collé (titre, « Nouvelle », années) ; ouvrir une action masque la liste et
  affiche l'éditeur ; au retour, l'année choisie est conservée.
- Sur ordinateur (≥ 1024 px) : liste en colonne de gauche, éditeur à droite ; glisser-déposer en plus des boutons.
