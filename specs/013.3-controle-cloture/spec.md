# Feature Specification: Contrôle de caisse et clôture du mois

**Feature Branch**: `013.3-controle-cloture`

**Created**: 2026-12-24

**Status**: Implemented (vérification complète à faire)

**Input**: `docs/specs-input/013.3-controle-cloture/spec-input.md` (SPEC 013.3, enfant de la SPEC 013 ; P2 ; dépend de 013)

## Maquettes de référence

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Contrôle des espèces puis clôture du mois | `BO-Mobile-Cloture` | `BO-PC-Cloture` |

## Clarifications

### Session 2026-12-24

- Q: Bloquer la clôture s'il reste des opérations « À valider » ? → A: non : l'entrée de la spec la laisse possible, avec
  l'avertissement en tête. Ces opérations restent validables ou refusables après la clôture. `[À CONFIRMER]` par le bureau.
- Q: Quel mois se clôture ? → A: un mois terminé, dans l'ordre : le plus ancien mois non clôturé depuis la première
  opération. Un mois clôturé ferme aussi toute date antérieure.
- Q: Qui valide l'écart de caisse ? → A: un administrateur autre que la personne qui a compté (SPEC 013, FR-006).
- Q: « Reçu envoyé » ? → A: l'envoi n'est pas enregistré ; la vérification porte sur les cotisations sans reçu établi.

## User Scenarios & Testing

### User Story 1 - Compter les espèces (Priority: P2)

Le trésorier compte les espèces et enregistre le résultat.

**Independent Test**: sur un compte Espèces à 18 400 MRU, saisir 18 000 : l'écart −400 s'affiche et une opération
« Écart de caisse » de 400 MRU attend une validation.

**Acceptance Scenarios**:

1. **Given** un compte Espèces, **When** je saisis le montant compté, **Then** l'écart avec le solde théorique s'affiche
   en direct.
2. **Given** un écart non nul, **When** j'enregistre, **Then** une opération « Écart de caisse » à valider par un autre
   administrateur est créée.
3. **Given** un écart nul, **When** j'enregistre, **Then** le contrôle est gardé avec la date et mon nom, sans opération.

### User Story 2 - Clôturer le mois (Priority: P2)

Un administrateur vérifie le mois puis le clôture.

**Independent Test**: clôturer le mois passé ; une dépense datée de ce mois est refusée, l'annulation d'une opération de
ce mois crée une opération du jour.

**Acceptance Scenarios**:

1. **Given** un mois terminé, **When** j'ouvre la clôture, **Then** je vois les vérifications (opérations à valider,
   contrôle des espèces, justificatifs, reçus) et les totaux du mois.
2. **Given** ces vérifications, **When** je confirme, **Then** le mois est clôturé : ses opérations ne peuvent plus être
   modifiées ni ajoutées, seulement annulées par une opération du mois en cours.

### Edge Cases

- Opérations encore « À valider » : clôture possible, avertissement en premier.
- Solde changé pendant le comptage : enregistrement refusé, l'écran recharge le solde.
- Écart déjà en attente sur le compte : nouvel écart refusé, sinon il serait compté deux fois.
- Dépenses en espèces à valider : elles ne sont pas dans le solde ; l'écran le rappelle avec leur montant.
- Aucun compte Espèces actif, ou aucun mois à clôturer : l'écran le dit.
- Deux clôtures ou une saisie simultanées : une seule passe ; aucune opération n'entre dans un mois clôturé.
- Dépense refusée d'un mois clôturé : elle ne se corrige plus, elle se ressaisit à une date ouverte.

## Requirements

- **FR-001**: La clôture DOIT être réservée aux administrateurs et inscrite au journal.
- **FR-002**: Un contrôle DOIT porter sur un compte Espèces actif et garder solde théorique, montant compté, écart,
  auteur et date ; il est inscrit au journal.
- **FR-003**: Un écart DOIT créer une opération « Écart de caisse » (dépense s'il manque de l'argent, recette s'il y en a
  trop), à valider par un administrateur autre que son auteur, sans effet sur le solde avant validation.
- **FR-004**: Aucune opération NE DOIT être ajoutée, déplacée ou modifiée dans un mois clôturé, même par une version
  précédente de l'API ; valider, refuser et annuler restent possibles.
- **FR-005**: La clôture DOIT garder les totaux du mois au moment où elle est faite ; elle ne se modifie ni ne se supprime.
- **FR-006**: Le trésorier DOIT voir les vérifications et l'état de la clôture, sans pouvoir clôturer.

## Key Entities

- **Contrôle de caisse** : compte, solde théorique, montant compté, écart, opération d'écart, auteur, date.
- **Clôture** : mois, recettes, dépenses, solde de fin de mois, opérations à valider, auteur, date.

## Success Criteria

- **SC-001**: Un contrôle sans écart s'enregistre en moins de 30 secondes, au téléphone comme sur ordinateur.
- **SC-002**: 100 % des saisies datées d'un mois clôturé sont refusées, par l'API comme par la base.
- **SC-003**: 100 % des écarts comptés dans un solde ont été validés par une autre personne.

## Assumptions

- Pas de réouverture d'un mois clôturé : aucun document ne la prévoit.
- Les noms arabes « عجز الصندوق » et « فائض الصندوق » des catégories d'écart sont à relire par le bureau `[À CONFIRMER]`.
- Dès son premier contrôle, ou après une clôture, un compte garde son solde d'ouverture et ne se supprime plus : un
  manque ne peut pas être effacé en changeant ce solde.
- Un contrôle fait après la fin du mois vaut pour ce mois : la vérification est informative.
- Un écart validé compte dans les rapports, dans sa catégorie.
- La planche ne montre pas le chemin d'accès : un lien « Contrôle et clôture » est ajouté à l'écran Caisse.
