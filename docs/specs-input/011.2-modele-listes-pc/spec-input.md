### SPEC 011.2 — Modèle commun des listes sur ordinateur

**Spec parente** SPEC 011 (US4) · **Branche** `011.2-modele-listes-pc` · **Priorité** P1 · **Dépend de** 001

### Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Liste sans fiche ouverte | listes en cartes, défilement vertical (`BO-Mobile-Registre`, `BO-Mobile-Caisse`…) | `BO-PC-Registre`, `BO-PC-Caisse`, `BO-PC-Journal` |
| Liste avec fiche ouverte à droite | la fiche est un écran à part | `BO-PC-Validation`, `BO-PC-Cartes`, `BO-PC-Bureau-Membre` |
| Menu réduit | — | BO-PC-Caisse-Reduit |

#### User Scenarios & Testing

**US1 — Trouver une ligne sans faire défiler la page (P1)** *Test indépendant* : sur un écran de 1366 × 768, ouvrir la caisse (52 opérations) ; la page ne défile pas, le tableau affiche autant de lignes que la hauteur le permet et la pagination mène aux autres.

1. **Quand** j'ouvre une liste, **alors** je vois des onglets rapides avec leur nombre, une recherche, des filtres, le tableau et la pagination, toujours à la même place.
2. **Étant donné** « Lignes : Auto », **alors** le nombre de lignes s'adapte à la hauteur de l'écran ; je peux aussi choisir un nombre fixe.
3. **Quand** je clique sur un titre de colonne, **alors** la liste est triée ; un second clic inverse l'ordre.
4. **Quand** aucun résultat ne correspond, **alors** « Aucun résultat pour ces filtres » s'affiche, avec « Modifiez la recherche ou effacez les filtres pour revoir la liste. » et « Effacer les filtres ».
5. La recherche ignore les accents et les majuscules. Le pied du tableau indique « 1 à 10 sur 52 » et propose « Auto », 10, 25 ou 50 lignes.

**US2 — Consulter et agir dans la fiche (P1)**

1. **Quand** je clique sur une ligne, **alors** sa fiche s'ouvre à droite ; la ligne reste repérée et des flèches mènent à la précédente ou à la suivante.
2. **Quand** je ferme la fiche, **alors** le focus clavier revient sur la ligne.

**US3 — Agir sur plusieurs lignes (P2)**

1. **Quand** je coche des lignes, **alors** une barre remplace les filtres : « {n} lignes sélectionnées », « Sélectionner les {n} » pour tout le résultat, les actions possibles et « Annuler la sélection ».
2. **Quand** aucune ligne cochée n'est concernée par l'action, **alors** un message l'explique et rien ne change.

**US4 — Exporter (P2)**

1. **Quand** je choisis « Excel (.xlsx) » ou « PDF à imprimer », **alors** l'export contient la sélection, ou à défaut les lignes filtrées, et le menu l'annonce avant le clic.

#### Edge Cases

- Liste courte : la carte s'ajuste au nombre de lignes, sans grand vide.
- Fenêtre de moins de 1000 px de large : la fiche passe au-dessus du tableau ; à 1300 px ou moins, le menu latéral se réduit seul.
- Colonnes secondaires masquées quand la place manque ; leur contenu reste dans la fiche.

#### Requirements

- **FR-001** : Toutes les listes du backoffice PC DOIVENT utiliser le même composant de tableau.
- **FR-002** : Aucune page PC du backoffice NE DOIT défiler entre 1180 × 760 et 1920 × 1080 (NFR-08).
- **FR-003** : Le tri, les filtres, la recherche et la page DOIVENT être appliqués par l'API, pas sur les seules lignes affichées.
- **FR-004** : Un écran DOIT avoir un seul bouton principal doré : dans l'en-tête, ou dans la fiche quand elle est ouverte.
- **FR-005** : Tout export DOIT être inscrit au journal (SPEC 011.1).

#### Success Criteria

- **SC-001** : Les 11 listes passent le même jeu de tests (tri, filtre, pagination, sélection, clavier).
- **SC-002** : Une page de liste répond en moins de 500 ms pour 5 000 lignes.
