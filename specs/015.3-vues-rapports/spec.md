# Feature Specification: Vue « Rapports : catégories, subventions, soldes » (SPEC 015.3)

**Feature Branch**: `015.3-vues-rapports`
**Created**: 2026-12-30
**Status**: Implemented (écarts de maquette à arbitrer)
**Input**: `docs/specs-input/015.3-vues-rapports/spec-input.md` (enfant de la SPEC 015, US1 et FR-001 ; priorité P2 ;
dépend des SPEC 015.4 et 011.2).

## Maquettes de référence

| Vue | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Catégories, subventions, soldes | sections de `BO-Mobile-Rapports` | `BO-PC-Rapports-Categories` (trois onglets) |

## Clarifications

### Session 2026-12-30

- Q: « Statut » propose « En cours » et « Soldée » sur la planche ; la SPEC 015.1 (FR-004) a « Accordée », « En cours »
  et « Clôturée ». → A: « Soldée » est un état d'affichage de cette liste, comme sur la planche : subvention « En
  cours » dont le reçu est entièrement dépensé (reçu > 0 et reste nul). « Accordée » et « Clôturée » restent affichées
  et ne sont proposées dans le filtre que s'il en existe.
- Q: La liste des subventions montre-t-elle les clôturées ? → A: Non par défaut (SPEC 015.1, FR-004) ; le filtre
  « Statut » = « Clôturée » les affiche.
- Q: Les subventions suivent-elles l'exercice choisi ? → A: Non : comme aujourd'hui (SPEC 015), la liste ne dépend pas
  de l'exercice.
- Q: La planche montre « Rapport (PDF) » dans les fiches. Que fait-il pour une catégorie ou un compte ? → A: Rien n'est
  prévu par l'entrée : le bouton et « Ouvrir le détail » ne sont donnés qu'aux subventions.
- Q: Où vont « Bilan de l'exercice (Excel) » et « État des cotisations », absents de la planche ? → A: Ils restent dans
  l'onglet « Catégories » (décision de la SPEC 037) : l'export dans la barre des onglets de la liste, le bloc sous la liste.

## User Scenarios & Testing

### User Story 1 - Lire les trois listes sur ordinateur (Priority: P1)

Le trésorier ouvre Rapports, choisit un onglet et parcourt une liste triable, avec recherche, filtres et pagination ;
un clic sur une ligne ouvre sa fiche.

**Independent Test** : la somme des dépenses par catégorie est égale au total de l'en-tête.

**Acceptance Scenarios**:

1. **Given** l'onglet « Catégories », **Then** je vois « Catégorie », « Type », « Montant (MRU) », « Part du total » et
   les vues « Toutes », « Recettes », « Dépenses » avec leur nombre.
2. **Given** l'onglet « Subventions », **Then** je vois « Financeur », « Projet », « Reçu (MRU) », « Dépensé (MRU) »,
   « Reste (MRU) », « Statut », le bouton « Ajouter » et le filtre « Statut ».
3. **Given** l'onglet « Soldes par compte », **Then** je vois « Compte », le solde d'ouverture daté, « Entrées »,
   « Sorties », le solde de clôture daté et « Transferts entre comptes compris ».
4. **When** je clique sur une ligne, **Then** sa fiche s'ouvre (catégorie : part et exercice ; subvention : reçu,
   dépensé, reste, statut ; compte : les quatre soldes).
5. **When** je clique « Ouvrir le détail » dans la fiche d'une subvention, **Then** la vue de la SPEC 015.1 s'ouvre ;
   « Ajouter » ouvre la SPEC 015.5.
6. **When** j'ouvre `/reports?view=accounts` (ou `categories`, `grants`), **Then** l'onglet demandé est choisi.

### User Story 2 - Exporter une liste (Priority: P2)

1. **When** je choisis « Excel (.xlsx) » ou « PDF à imprimer », **Then** le fichier contient la sélection, à défaut les
   lignes filtrées, dans l'ordre de l'écran, et l'export est inscrit au journal (SPEC 011.2, US4 et FR-005).
2. **Given** un éditeur ou un visiteur, **Then** l'export est refusé (403, 401).

### User Story 3 - Lire au téléphone (Priority: P2)

1. **Given** 390 px, **Then** je vois « Recettes par catégorie » et « Dépenses par catégorie » (barre, montant, part),
   « Subventions » avec « + Ajouter », « Rapport » et « Reçu … · dépensé … (… %) · reste … », puis « Soldes par
   compte » ; aucun défilement horizontal.

### Edge Cases

- Liste vide (exercice sans opération, aucune subvention) : message propre à la liste, rien d'inventé.
- Part non nulle arrondie à 0 : « < 1 % ».
- Reste négatif : affiché avec « − » ; la fiche signale le dépassement (SPEC 015).
- Compte désactivé : « (désactivé) » après son nom.
- Exercice en cours : le solde de clôture est daté du jour.
- Changement d'exercice avec une fiche ouverte : la fiche ne montre jamais les chiffres d'un autre exercice.

## Requirements

- **FR-001** : Les parts DOIVENT être calculées séparément pour les recettes et les dépenses.
- **FR-002** : Les trois listes DOIVENT utiliser le composant de liste commun (SPEC 011.2, FR-001).
- **FR-003** : L'onglet affiché DOIT être donné par l'adresse (`view`).
- **FR-004** : Les exports DOIVENT être réservés aux administrateurs et trésoriers et inscrits au journal.
- **FR-005** : Le téléphone garde les trois sections, dont les soldes par compte.

## Success Criteria

- **SC-001** : La somme des lignes « Dépense » de la liste des catégories égale « Dépenses » de l'en-tête.
- **SC-002** : Aucun défilement horizontal de 360 à 1920 px.

## Assumptions

- Les trois listes tiennent en quelques dizaines de lignes : elles sont triées et filtrées dans l'écran, comme le
  registre et les cotisations.
- « Ajouter » et « Exporter » suivent les droits de l'écran Rapports (administrateur, trésorier).
- Libellés des rapports (écran et exports) : « Dons », « Cotisations », « Subventions », « Autres recettes » et
  « Autres dépenses », comme les planches, pour les catégories d'origine de la caisse tant qu'elles ne sont pas
  renommées. La caisse et la page « Transparence » gardent le nom de la catégorie.
- Sur les trois listes des rapports, la fiche reste à côté du tableau jusqu'à 1000 px, comme la planche ; les autres
  listes gardent le seuil de 1180 px de la SPEC 011.2.
