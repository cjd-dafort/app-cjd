# Feature Specification: Ajouter ou modifier un partenaire

**Feature Branch**: `007.2-partenaire`

**Created**: 2026-12-24

**Status**: Implemented

**Input**: `docs/specs-input/007.2-partenaire/spec-input.md` (SPEC 007.2, enfant de la SPEC 007 ; P1 ; dépend de 007 et 003)

## Maquettes de référence

Source primaire : artifact de maquette, lu le 2026-12-24. Mobile et ordinateur à égalité.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire partenaire | `BO-Mobile-Bureau-Partenaire` | `BO-PC-Bureau-Partenaire` |
| Textes « Devenir partenaire » | onglet Partenaires de `BO-Mobile-Bureau` (feuille FR / AR) | `BO-PC-Bureau` (inchangé) |

## Clarifications

### Session 2026-12-24

- Q: Que voit un éditeur quand le partenaire finance une subvention (les subventions sont réservées à l'administrateur et au trésorier) ? → A: La note, sans intitulé (« … aussi bailleur d'une subvention … ») ; l'intitulé n'est envoyé qu'à un administrateur. Aucun montant, aucune date, pour personne.
- Q: Que devient le lien entre subvention et partenaire à la suppression ? → A: La subvention garde le nom du bailleur, saisi sur elle ; le rattachement au partenaire disparu est retiré (plus de logo).
- Q: Une subvention liée à un partenaire masqué reste-t-elle modifiable ? → A: Oui : un rattachement inchangé est accepté ; on ne peut pas en choisir un nouveau parmi les masqués.
- Q: Quel titre de section citer dans l'aide de la bascule (la maquette écrit « Ils nous soutiennent ») ? → A: Le titre réel du site, « Ils nous accompagnent ».
- Q: « Une note le signale » : plusieurs subventions ? → A: Une note ; l'administrateur voit tous les intitulés.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Gérer un logo partenaire (Priority: P1)

Un éditeur ou un administrateur ajoute ou modifie un partenaire sur une page dédiée : logo, nom, lien facultatif, visibilité.

**Why this priority**: les logos sont la reconnaissance publique du soutien des partenaires.

**Independent Test**: ajouter un partenaire depuis l'onglet « Partenaires », le voir sur le site, le masquer, vérifier qu'il reste dans le backoffice.

**Acceptance Scenarios**:

1. **Given** la page « Ajouter un partenaire », **When** j'enregistre nom, logo et lien facultatif, **Then** je reviens à la liste et le logo apparaît dans « Ils nous accompagnent ».
2. **Given** un partenaire visible, **When** je désactive « Visible sur le site » et j'enregistre, **Then** le logo disparaît du site et le partenaire reste listé « Masqué ».
3. **Given** un partenaire lié à une subvention (SPEC 015), **When** j'ouvre sa page, **Then** une note le signale ; et le nom du bailleur reste dans les rapports, même après masquage ou suppression.
4. **Given** un partenaire existant, **When** je choisis « Remplacer » et un nouveau fichier, puis « Enregistrer », **Then** le nouveau logo remplace l'ancien, affiché en entier.
5. **Given** un nom ou un logo manquant, ou un lien invalide, **When** j'enregistre, **Then** l'erreur s'affiche sous le champ, le focus va sur le premier champ en erreur et rien n'est enregistré.

### User Story 2 - Modifier un texte « Devenir partenaire » sur mobile (Priority: P2)

Un administrateur touche un des quatre publics ; une feuille montre titre et texte en FR et en AR.

**Why this priority**: textes rarement modifiés.

**Independent Test**: à 390 px, toucher « Entreprises privées », modifier, enregistrer.

**Acceptance Scenarios**:

1. **Given** l'onglet « Partenaires » au téléphone, **When** je touche un des quatre publics, **Then** une feuille montre titre et texte FR et AR, modifiables, avec « Annuler » et « Enregistrer ».

### Edge Cases

- Partenaire introuvable (supprimé ailleurs) : message et lien de retour à la liste.
- Modification simultanée : refus avec auteur et heure, bouton « Recharger » (SPEC 007, FR-009).
- Envoi du logo en cours : « Enregistrer » indisponible.
- Média du logo illisible : le logo actuel est conservé à l'enregistrement.
- Éditeur : aucune action de suppression ; l'API la refuse (403).

## Requirements *(mandatory)*

- **FR-001**: La suppression d'un partenaire DOIT être réservée aux administrateurs, demander confirmation et proposer d'abord le masquage.
- **FR-002**: L'ajout et la modification DOIVENT se faire sur une page dédiée (retour ou fil d'Ariane, « Annuler », « Enregistrer »), mobile et ordinateur.
- **FR-003**: La page DOIT offrir : aperçu du logo en entier et « Remplacer », nom, lien facultatif (« Sans lien, le logo n'est pas cliquable. »), bascule « Visible sur le site » avec une aide qui décrit son effet.
- **FR-004**: La page DOIT signaler qu'un partenaire finance une subvention ; l'intitulé n'est montré qu'aux administrateurs ; aucun montant n'est montré.
- **FR-005**: Masquer ou supprimer un partenaire NE DOIT PAS modifier le nom du bailleur dans les rapports, ni empêcher de modifier la subvention.
- **FR-006**: Au téléphone, chaque public DOIT être une ligne tactile (administrateur) qui ouvre une feuille FR / AR ; l'éditeur reste en lecture seule.

### Key Entities

- **Partenaire** (SPEC 007, inchangé) : nom, logo, lien, visible, ordre.
- **Subvention** (SPEC 015) : bailleur (texte), rattachement facultatif à un partenaire.

## Success Criteria *(mandatory)*

- **SC-001**: Ajouter un partenaire prend moins de 2 minutes, au téléphone comme sur ordinateur.
- **SC-002**: Aucun défilement horizontal de 360 à 1920 px ; accessibilité sans violation détectée.
- **SC-003**: 100 % des suppressions tentées par un éditeur ou un visiteur sont refusées.
- **SC-004**: Après suppression d'un partenaire bailleur, 100 % des rapports gardent son nom.

## Assumptions

- Le stockage, la validation, les droits et le site public de la SPEC 007 sont réutilisés ; aucun changement de schéma.
- Publication immédiate (SPEC 007, FR-002).
- Le texte alternatif du logo sur le site est le nom du partenaire : la page ne demande pas de description d'image.
- La barre d'onglets du backoffice reste visible sous la barre « Annuler / Enregistrer » au téléphone (convention de la coque, SPEC 016), bien que la planche ne la dessine pas.
- Le recadrage d'un logo non vectoriel (SPEC 003.1) reste proposé.
