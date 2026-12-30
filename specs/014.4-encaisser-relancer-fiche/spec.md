# Feature Specification: Fiche d'un membre — encaisser et relancer

**Feature Branch**: `014.4-encaisser-relancer-fiche` · **Created**: 2026-12-30 · **Status**: Draft · **Priorité**: P1

**Input**: `docs/specs-input/014.4-encaisser-relancer-fiche/spec-input.md`

**Specs parentes**: SPEC 014 (US1 à US3), 022 (mois et montants), 014.3 (relance), 011.2 (listes), 011.3 (saisie protégée).

## Maquettes de référence

Artifact de maquette, version `1798353991-c599`.

| Vue | Mobile (390 px) | Ordinateur (1440 px) |
|---|---|---|
| Fiche du registre, étapes « Encaisser » et « Relancer » | `BO-Mobile-Membre` | `BO-PC-Registre` (panneau) |
| Fiche des cotisations | `BO-Mobile-Membre` | `BO-PC-Cotisations` (panneau) |

Les noms, montants et numéros des planches sont des exemples, jamais recopiés comme contenu.

## Existant réutilisé

La fiche du membre, son formulaire, les deux panneaux (registre et cotisations), les vues « Encaisser » et
« Relancer » (SPEC 036) et les opérations d'encaissement, d'annulation et de relance existent déjà. Cette spec aligne
la fiche sur les planches et fait tenir l'encaissement et la relance **dans le panneau** sur ordinateur. Elle
remplace la décision de la SPEC 036 qui ouvrait la vue « Encaisser » pour une sélection.

## Clarifications

### Session 2026-12-30 (réponses d'après les planches et les specs, hypothèses à confirmer)

- Q: Écarts entre la planche et l'écran ? → A: la planche est suivie (demande de l'utilisateur), y compris pour le
  panneau « Nouveau membre » et la ligne « Dernière relance », retirée de la fiche (remplace la SPEC 014.3, FR-005,
  sur ce point). Écarts gardés : cibles de 44 px, « Compte bancaire » (nom du compte), « Annuler » réservé à
  l'Administrateur, sections gardées sous les informations, pas de « Statut » à l'ajout, explication quand un membre
  n'a pas de téléphone.
- Q: À quelle largeur le panneau s'ouvre-t-il ? → A: registre à partir de 1280 px ; Cotisations dès 1024 px
  (panneau de la liste commune).
- Q: « Annuler » après un encaissement pour le Trésorier, alors que seul l'Administrateur annule un paiement
  (SPEC 014, FR-002) ? → A: La règle de droit est gardée : « Annuler » n'est proposé qu'à l'Administrateur ; le
  Trésorier voit le message seul. `[À CONFIRMER]` par le bureau. `[écart signalé]`
- Q: Que fait « Annuler » après « Fiche enregistrée » ? → A: Il réenregistre les valeurs précédentes. Il n'est pas
  proposé après un ajout, ni quand l'enregistrement a changé l'exemption (historisée) ou le statut (la carte d'un
  ancien membre est révoquée et ne revient pas), ni sur une fiche qui n'avait pas de téléphone.
- Q: Sections de la fiche absentes des planches (détail de la cotisation, historique, export, anonymisation,
  suppression, notes, lien vers la carte) ? → A: Gardées sous les informations : elles sont exigées par les SPEC 014,
  021 et 022. `[écart signalé]`
- Q: Nom du quatrième compte ? → A: « Compte bancaire », comme la SPEC 036.
- Q: Reçu après un encaissement dans le panneau ? → A: Créé comme pour tout paiement ; il se consulte et s'envoie
  depuis l'historique. Pas d'ouverture de WhatsApp depuis l'étape « Encaisser ».

## User Scenarios & Testing

### User Story 1 — Encaisser sans quitter la fiche (P1)

*Test indépendant* : encaisser deux mois depuis la fiche ; le statut passe « À jour ».

1. **Given** un membre qui doit deux mois, **When** je clique « Encaisser » sur ordinateur, **Then** l'étape s'ouvre
   dans le panneau, les mois dus déjà choisis et le total affiché.
2. **Given** l'étape ouverte, **When** aucun mois n'est choisi, **Then** le bouton dit « Choisissez un mois » et reste
   grisé.
3. **Given** des mois choisis, **When** j'encaisse, **Then** la ligne, les compteurs et la fiche changent tout de
   suite et « {montant} MRU encaissés pour {nom} » s'affiche.
4. **Given** ce message et un Administrateur, **When** je clique « Annuler » dans les 8 secondes, **Then** les mois
   redeviennent dus et la contre-opération est créée en caisse.
5. **Given** un membre à jour sur l'écran Cotisations, **When** je clique « Encaisser d'avance », **Then** le premier
   mois à venir est choisi.

### User Story 2 — Relancer sans quitter la fiche (P1)

*Test indépendant* : relancer un membre en retard depuis son panneau ; la date de relance est notée.

1. **Given** un membre en retard, **When** je clique « Relancer » sur ordinateur, **Then** le message modifiable
   s'affiche dans sa langue, avec « Jamais relancé cette année » ou la dernière relance.
2. **When** je clique « WhatsApp », **Then** WhatsApp s'ouvre avec ce texte, la relance est notée et « Message prêt
   pour {nom} : envoyez-le dans WhatsApp » s'affiche.

### User Story 3 — Enchaîner une sélection (P2)

*Test indépendant* : sélectionner trois membres en retard, encaisser le premier, passer le deuxième.

1. **Given** plusieurs membres sélectionnés, **When** je clique « Encaisser » ou « Relancer », **Then** le panneau
   s'ouvre sur le premier qui doit quelque chose, avec « Membre 1 sur 3 ».
2. **When** je clique « Passer », **Then** le suivant s'affiche, sans rien enregistrer.
3. **Given** une sélection sans retard, **Then** « Aucun membre en retard dans la sélection » s'affiche.

### User Story 4 — Lire et modifier la fiche (P1)

*Test indépendant* : ouvrir une fiche dans les deux formats, mettre « Exempté·e » sur « Oui », enregistrer.

1. **Given** une fiche ouverte sur ordinateur, **Then** elle montre le nom, « {numéro} · membre actif » ou
   « · ancien membre », la cotisation et « {montant} MRU dus » ou « Aucun montant dû », puis les champs de la planche.
2. **When** j'enregistre une modification, **Then** « Fiche enregistrée » s'affiche, annulable 8 secondes.
3. **When** je mets « Exempté·e de cotisation » sur « Oui » (avec son motif), **Then** la cotisation devient
   « Exempté » et plus rien n'est dû.
4. **Given** une fiche au téléphone, **Then** « Encaisser » et « Relancer » ouvrent leurs vues (014.6, 014.3).

### Edge Cases

- Montant à confirmer (pas de barème ou pas de catégorie) : rien à encaisser dans le panneau ; l'écran l'explique.
- Membre sans téléphone : « Relancer » indisponible, avec l'explication ; ignoré dans une file de relance.
- Membre qui a payé entre-temps : le montant est refusé, la fiche est relue, rien n'est compté deux fois.
- Échec de l'encaissement : l'étape reste ouverte avec les mois choisis ; la file n'avance pas.
- Modifications non enregistrées : changer de membre ou fermer demande confirmation (SPEC 011.3).
- « Retour » ou Échap dans une étape : retour à la fiche, la file est abandonnée.
- Fenêtre qui repasse sous 1280 px pendant une étape : la saisie en cours n'est pas enregistrée.

## Requirements

- **FR-001** : L'encaissement et la relance du panneau DOIVENT porter sur le membre affiché, sans nouvelle sélection.
- **FR-002** : Annuler un encaissement DOIT rouvrir les mois et créer la contre-opération, pour l'Administrateur seul.
- **FR-003** : L'étape « Encaisser » DOIT montrer « À encaisser » et le total, les mois dus (« {x} dus », « Reste
  {x} ») et les trois suivants (« Avance {x} »), « Reçu sur le compte » (« Espèces » présélectionné, « Bankily »,
  « Masrvi », « Compte bancaire »), la mention de la recette créée avec le lien « formulaire complet », « Retour » et
  « Encaisser {montant} ».
- **FR-004** : L'étape « Relancer » DOIT montrer le choix de la langue, le message modifiable, l'état de la dernière
  relance, « Retour » et « WhatsApp ». Rien n'est envoyé automatiquement.
- **FR-005** : Le registre DOIT proposer « Encaisser » et « Relancer » seulement si le membre doit quelque chose ;
  l'écran Cotisations DOIT proposer « Encaisser d'avance » quand tout est payé.
- **FR-006** : La fiche DOIT finir par « Annuler » et « Enregistrer » (ou « Ajouter »).
- **FR-007** : Les droits, le journal d'activité et la protection des données des SPEC 014 et 022 restent inchangés.
- **FR-008** : Au téléphone, aucune fonction existante ne DOIT régresser ; aucun défilement horizontal de 360 à
  1920 px.

## Success Criteria

- **SC-001** : Depuis une liste, un encaissement des mois dus se fait en 2 clics après l'ouverture de la fiche.
- **SC-002** : Trois membres sélectionnés sont traités sans rouvrir la liste.
- **SC-003** : Chaque scénario ci-dessus a son test ; les parcours passent aux formats mobile et ordinateur.

## Assumptions

- Le panneau existe à partir de 1280 px (registre actuel) ; en dessous, « Encaisser » et « Relancer » ouvrent leurs vues.
- Aucune donnée nouvelle n'est enregistrée ; aucune migration n'est attendue.
- Hors lot : révocation de la carte d'un ancien membre (021.1), photo (021.2).
