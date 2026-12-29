# Feature Specification: Vues PC — membres, cotisations et cartes

**Feature Branch**: `036-vues-membres-cotisations` · **Created**: 2026-12-29 · **Status**: Draft

**Input**: `docs/specs-input/036-vues-membres-cotisations/spec-input.md`, qui regroupe les vues 014.1 « Registre des
membres », 014.5 « Cotisations », 014.6 « Encaisser une cotisation », 014.2 « Barème », 014.3 « Relancer les retards »
et 021.3 « Cartes de membre ». Leurs `spec-input.md` font partie de cette spec et ne sont pas recopiés ici.

**Specs parentes** : SPEC 014, 021, 022 (barème), 011.2 (listes), 011.3 (saisie, confirmations).

## Maquettes de référence

Artifact de maquette, version `1798353991-c599` : `BO-PC-Registre`, `BO-PC-Cotisations`, `BO-PC-Encaissement`,
`BO-PC-Bareme`, `BO-PC-Relance`, `BO-PC-Cartes`. Le lot porte sur l'ordinateur (à partir de 1024 px) ; au téléphone
rien ne doit régresser.

## Clarifications

### Session 2026-12-29

Réponses prises d'après la maquette, les entrées du lot et les tickets Trello (déroulé autonome).

- Q: Ajouts au téléphone listés par le lot (filtre « Bloquées », cotisants et attendu du barème) ? → A: Hors lot.
- Q: Barème « Annuelle » ? → A: Écart gardé (SPEC 022) : périodicité « Mensuelle » seulement. Le délai de paiement et
  « Corriger une erreur », absents de la planche, sont gardés.
- Q: Fiche à droite des listes ? → A: La fiche existante est réutilisée. Son contenu relève des tickets 014.4 (membre)
  et 021.1 / 021.2 (carte), hors lot.
- Q: « Encaisser » sur une sélection, sans la fiche 014.4 ? → A: La vue « Encaisser » s'ouvre sur les membres qui
  doivent quelque chose, l'un après l'autre (« Encaisser un autre membre » passe au suivant).
- Q: Export « PDF à imprimer » des listes ? → A: Excel / CSV existants seulement ; le PDF n'est pas livré pour ces
  trois listes (aucun rendu serveur) `[écart signalé]`.
- Q: Nom du quatrième compte ? → A: « Compte bancaire » (entrée 014.6).

- Q: « Annulable 8 secondes » après la génération de cartes (021.3) ? → A: Non livré : l'API n'a pas d'annulation de
  génération et la révocation est un autre acte, réservé à l'administrateur `[écart signalé]`.
- Q: Montant du barème laissé vide (014.2, scénario 3) ? → A: La règle de la SPEC 022 l'emporte (FR-003) : une
  catégorie jamais fixée peut rester vide `[écart signalé]`.

Après la revue de la maquette (18 écarts corrigés d'après les planches) :

- Cotisations : le panneau de droite est celui de la planche (reste dû, douze mois, « Relancer », « Encaisser ») et
  remplace ici la fiche réutilisée. L'historique et l'annulation d'un paiement s'ouvrent depuis « Membres ».
- « Exporter » est dans la barre d'onglets des listes. Cotisations et cartes s'exportent en CSV (nouvel export des
  cartes, inscrit au journal) ; le registre en .xlsx, pour l'administrateur seulement.
- Chaque export suit ce que le menu annonce (SPEC 011.2) : les lignes cochées, sinon le résultat filtré, recherche
  comprise. Le bouton est absent pour qui n'a pas le droit d'exporter (011.2 FR-009 l'emporte sur 014.1).
- Cotisations : le rappel du barème sous les compteurs n'est plus affiché sur ordinateur, absent de la planche ; la
  mensualité est dite dans le panneau du membre et sur « Encaisser ».
- Encaisser : « Espèces » est présélectionné sur ordinateur ; « Encaisser » ouvre WhatsApp quand l'interrupteur est
  mis. Un bouton « Envoyer sur WhatsApp » n'apparaît que si la fenêtre ne s'est pas ouverte `[écart signalé]`. Le
  numéro du reçu reste affiché sous « Reçu PDF » (SPEC 022) `[écart signalé]`.

## User Scenarios & Testing

### User Story 1 — Parcourir le registre des membres (P1)

Scénarios de 014.1. *Test indépendant* : filtrer « En retard », sélectionner, relancer.

### User Story 2 — Suivre et encaisser les cotisations (P1)

Scénarios de 014.5 et 014.6. *Test indépendant* : encaisser 700 pour 1 000 dus ; 300 MRU restent.

### User Story 3 — Suivre les cartes de membre (P1)

Scénarios de 021.3. *Test indépendant* : générer les cartes à jour ; « À générer » tombe à 0.

### User Story 4 — Barème et relances (P2)

Scénarios de 014.2 et 014.3.

### Edge Cases

- Sélection sans aucun retard : « Aucun membre en retard dans la sélection ».
- Planche A4 : les cartes bloquées ou révoquées de la sélection sont ignorées.
- Membre sans téléphone : jamais proposé à la relance.

## Requirements

- **FR-001** : Chaque vue DOIT respecter les `FR-xxx` de son `spec-input.md`, citées `SPEC-NNN.x/FR-xxx`.
- **FR-002** : Les trois listes suivent 011.2 (onglets, filtres, recherche, tri, pagination, sélection, fiche).
- **FR-003** : Sur l'écran, la maquette fait foi ; sur une règle métier, la spec parente, sauf les « Clarifications ».
- **FR-004** : Aucun accès ni règle métier ne change.

## Success Criteria

- **SC-001** : 100 % des scénarios dessinés des six vues sont couverts par un test.
- **SC-002** : À 1440 px, textes, actions et états sont ceux des planches, sauf les écarts notés.
- **SC-003** : Aucun défilement horizontal de 360 à 1920 px ; les parcours au téléphone restent verts.

## Assumptions

- Les montants et noms des planches sont des exemples.
