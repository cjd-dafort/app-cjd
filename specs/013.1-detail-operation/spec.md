# Feature Specification: Détail d'une opération et annulation (enfant de la SPEC 013)

**Feature Branch**: `013.1-detail-operation`

**Created**: 2026-12-24

**Status**: Implemented

**Input**: `docs/specs-input/013.1-detail-operation/spec-input.md` (priorité P1, dépend de 013)

**Spec parente** : SPEC 013 — Caisse (`specs/013-caisse/`), US5 et US8 de la spec fonctionnelle. La SPEC 013 a livré le
détail d'une opération, la modification d'une dépense non validée par son auteur et l'annulation par contre-passation
avec motif. La présente spec **étend** cet écran pour le rendre conforme à ses planches : numéro d'opération, historique
des changements, originale barrée, règle de modification.

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Détail d'une opération, avec annulation | `BO-Mobile-Operation-Detail` | `BO-PC-Operation-Detail` |

Une dépense « À valider » garde sa page de décision (`BO-Mobile-Validation`, `BO-PC-Validation`, SPEC 013), complétée
par le numéro et l'historique détaillé.

## Clarifications

### Session 2026-12-24

Questions tranchées par l'agent ; le bureau peut les revoir.

- Q: Quelle règle autorise « Modifier » ? → A: Celle de la spec fonctionnelle SPEC 013 / US5.1, citée par la FR-002 :
  l'auteur, une dépense non validée (« À valider » ou « Rejetée »), **enregistrée depuis moins de 7 jours**. La condition
  « mois non clôturé » s'ajoutera avec la clôture (SPEC 013.3). Cela restreint la règle livrée par la SPEC 013.
- Q: Que devient une dépense de plus de 7 jours, non validée ? → A: (hypothèse) elle ne se modifie plus. En attente, un
  administrateur la valide ou la refuse ; refusée, elle reste visible sans effet sur le solde et une nouvelle dépense
  est saisie. L'annulation reste réservée aux opérations validées (SPEC 013). Elle ne compte plus parmi les « dépenses
  refusées à corriger » du tableau de bord.
- Q: Quelle forme a le numéro d'une opération ? → A: (hypothèse, d'après la planche) `OP-AAAA-NNNN` : AAAA = année de
  début de l'exercice de sa date à l'enregistrement, NNNN = compteur par exercice. Attribué une fois, jamais modifié ni
  réutilisé ; les opérations existantes sont numérotées dans l'ordre de leur saisie.
- Q: Quels changements l'historique détaille-t-il ? → A: (hypothèse) montant, date, compte, catégorie, libellé,
  bénéficiaire et remplacement du justificatif, avec ancienne et nouvelle valeur telles qu'au moment du changement. Les
  modifications antérieures à cette spec restent « modifiée », sans détail.
- Q: Qui annule ? → A: L'administrateur seulement (SPEC 013 / FR-015), inchangé.
- Q: La planche montre le rôle de l'auteur (« · trésorière ») et le nom du fichier joint. → A: (hypothèse) non repris :
  le genre du rôle n'est pas connu et le nom du fichier envoyé n'est pas conservé ; la carte indique « Photo » ou « PDF »
  et le poids.
- Q: La spec parente cite « US8 — Retrouver une opération » (filtres par tiers et montant). → A: hors périmètre : la
  spec d'entrée 013.1 ne les demande pas ; le journal filtré livré par la SPEC 013 reste le moyen de retrouver une
  opération.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consulter et corriger une opération (Priority: P1)

Un trésorier ou un administrateur ouvre une opération depuis la caisse, lit tout ce qui la concerne, corrige sa propre
dépense récente, ou (administrateur) l'annule avec un motif.

**Independent Test**: ouvrir une dépense validée depuis la caisse, l'annuler avec un motif ; une contre-opération
apparaît et l'originale est barrée.

**Acceptance Scenarios**:

1. **Given** la caisse, **When** je touche une opération, **Then** je vois montant, libellé, statut, compte, catégorie,
   tiers, auteur, numéro, justificatif et historique des changements.
2. **Given** une opération modifiable (SPEC-013/US5.1), **When** je touche « Modifier », **Then** le formulaire s'ouvre
   pré-rempli.
3. **Given** une opération validée, **When** je touche « Annuler l'opération » et saisis un motif, **Then** une
   opération inverse datée du jour est créée et l'originale reste visible, barrée, avec la mention « Annulée ».

### Edge Cases

- Motif vide ou blanc : refusé, à l'écran comme par l'API.
- Dépense modifiée après 7 jours par appel direct : refusée, rien ne change.
- Contre-passation : ni modifiable ni annulable ; elle renvoie à l'opération d'origine.
- Annulation d'un transfert : la contre-opération ramène le montant du compte de destination au compte source.
- Deux annulations simultanées : une seule est prise en compte.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le motif d'annulation DOIT être obligatoire.
- **FR-002**: Le bouton « Modifier » NE DOIT apparaître que si la règle de SPEC-013/US5.1 l'autorise (auteur, dépense non
  validée, moins de 7 jours) ; l'API DOIT refuser la modification dans les autres cas.
- **FR-003**: Chaque opération DOIT avoir un numéro unique et stable `OP-AAAA-NNNN`.
- **FR-004**: Chaque modification DOIT être tracée avec l'ancienne et la nouvelle valeur, visibles dans l'historique ;
  cette trace NE DOIT être ni modifiable ni supprimable.
- **FR-005**: Une opération annulée DOIT apparaître barrée et « Annulée », au détail comme au journal ; le détail DOIT
  dire qui l'a annulée, quand, pourquoi, et quelle contre-opération a été créée.
- **FR-006**: La confirmation d'annulation DOIT être une boîte de dialogue (feuille en bas au téléphone, boîte centrée
  sur ordinateur) qui annonce le montant et le compte de la contre-opération.
- **FR-007**: Les droits de la SPEC 013 restent : caisse réservée à l'administrateur et au trésorier (401 / 403),
  annulation réservée à l'administrateur ; aucune opération ne se supprime.

### Key Entities

- **Opération** (existant) : reçoit un numéro.
- **Changement d'opération** : opération, date, champ, ancienne valeur, nouvelle valeur.

## Success Criteria *(mandatory)*

- **SC-001**: Depuis le journal, une opération s'ouvre en un geste et montre les dix informations du scénario 1.
- **SC-002**: 100 % des annulations sans motif sont refusées (test automatisé).
- **SC-003**: 100 % des modifications postérieures à cette spec montrent ancienne et nouvelle valeur.
- **SC-004**: Écran validé en mobile (390 px) et desktop (1440 px), sans défilement horizontal de 360 à 1920 px, sans
  violation d'accessibilité détectée.

## Assumptions

- Réutilise le détail, la modification, l'annulation, les droits et la visionneuse des SPEC 013 et 013.2.
- L'auteur de l'historique est désigné par son nom d'affichage, jamais par son e-mail.

## Dépendances

- SPEC 013 (caisse), SPEC 013.2 (visionneuse).
