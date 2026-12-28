### SPEC 021.3 — Vue « Cartes de membre »

**Spec parente** SPEC 021 (US1, US2) · **Branche** `036-vues-membres-cotisations` · **Priorité** P1 · **Dépend de** 021, 011.2

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Cartes | `BO-PC-Cartes` (liste) |

#### Contenu de la vue

**Ordinateur**

- En-tête « Cartes de membre », « Exercice 2026-2027 · valables jusqu'au 31 août 2027 », boutons « Planche A4 » et « Générer les cartes à jour ({n}) ».
- Onglets « Toutes », « Actives », « À générer », « Bloquées », « Révoquées ». Filtres « Catégorie » et « Cotisation ». Recherche « Nom ou numéro ».
- Colonnes : « Membre » (photo ou initiales), « N° », « Catégorie » (masquée quand la fiche est ouverte), « Cotisation », « Carte ».
- Sélection : « Générer », « Planche A4 ».

**Téléphone** : nombres « Actives », « À générer », « Bloquées » ; filtres « Toutes », « À générer », « Actives », « Révoquées » ; par membre : numéro, catégorie, carte et cotisation (« En retard · doit sept. et oct. ») ; « Planche A4 », « Générer 10 cartes ».

#### Messages

« {n} cartes générées » (annulable 8 secondes), « Aucune carte à générer dans la sélection », « Planche A4 prête : {n} cartes ».

#### User Scenarios & Testing

*Test indépendant* : générer les 10 cartes ; l'onglet « À générer » tombe à 0 et « Actives » passe à 34.

1. **Quand** je génère les cartes à jour, **alors** seules celles des membres à jour ou exemptés sont créées ; le bouton est grisé s'il n'y en a aucune.
2. **Quand** je demande une planche sans sélection, **alors** elle contient toutes les cartes actives ; avec une sélection, les cartes choisies.

#### Différences

- Le filtre « Bloquées » manque au téléphone : à ajouter.

#### Non dessiné

- Sélection contenant des cartes bloquées ou révoquées pour une planche : elles DOIVENT être ignorées.

#### Requirements

- **FR-001** : Une seule carte active DOIT exister par membre et par exercice.
- **FR-002** : La planche DOIT être un PDF de 10 cartes par page, recto puis verso.
- **FR-003** : La génération groupée DOIT être inscrite au journal, membre par membre.
