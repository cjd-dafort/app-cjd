# Feature Specification: Ajouter ou modifier un membre du bureau

**Feature Branch**: `007.1-membre-bureau`

**Created**: 2026-12-24

**Status**: Implemented (vérification complète à faire, voir `tasks.md`)

**Input**: `docs/specs-input/007.1-membre-bureau/spec-input.md` (SPEC 007.1, enfant de la SPEC 007 ; P1 ; dépend de 007 et 003)

## Maquettes de référence

Source primaire : artifact de maquette, lu le 2026-12-24. Mobile et ordinateur à égalité.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire membre du bureau (aperçu sur ordinateur) | `BO-Mobile-Bureau-Membre` | `BO-PC-Bureau-Membre` |
| Anciens membres | `BO-Mobile-Anciens` | `BO-PC-Anciens` |

## Clarifications

### Session 2026-12-24

- Q: Qui peut voir et choisir la fiche du registre liée (le registre est réservé à l'administrateur et au trésorier) ? → A: L'administrateur. Un éditeur voit seulement qu'une fiche est liée, sans nom ni numéro ; ses enregistrements ne changent pas le lien.
- Q: Que devient le lien si la fiche est supprimée ou anonymisée ? → A: Il est retiré ; le membre du bureau reste inchangé (son nom public est tenu par le bureau).
- Q: Une fiche peut-elle être liée à plusieurs membres du bureau ? → A: Oui : une personne peut avoir une entrée « Ancien » et une entrée « Actif ».
- Q: La maquette montre des années de mandat (« 2023-2025 ») : d'où viennent-elles ? → A: Aucune donnée ne les porte et aucune exigence ne les demande : elles ne sont pas affichées. À confirmer avec le bureau.
- Q: Quand le changement de statut s'applique-t-il ? → A: À l'enregistrement du formulaire, avec les autres champs ; « Réactiver » s'applique tout de suite.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tenir l'équipe à jour (Priority: P1)

Un éditeur ou un administrateur ajoute, modifie, archive ou réactive un membre du bureau sur une page dédiée.

**Why this priority**: l'équipe est la vitrine de l'association ; elle change à chaque renouvellement du bureau.

**Independent Test**: ajouter un membre avec portrait et fonction FR/AR, le passer en « Ancien », le réactiver.

**Acceptance Scenarios**:

1. **Given** la page « Ajouter un membre du bureau », **When** j'enregistre nom, fonction FR, fonction AR et portrait, **Then** le membre apparaît dans l'équipe sur le site immédiatement.
2. **Given** un membre actif, **When** je choisis le statut « Ancien » et j'enregistre, **Then** il quitte le site et apparaît dans « Anciens membres ».
3. **Given** un ancien membre, **When** je touche « Réactiver » dans « Anciens membres », **Then** il redevient actif et revient sur le site.
4. **Given** un administrateur sur la page d'un membre, **When** il choisit « Supprimer », **Then** une confirmation propose plutôt « Ancien » ; la suppression est inscrite au journal.
5. **Given** un nom ou une fonction FR manquants, **When** j'enregistre, **Then** l'erreur s'affiche sous le champ, le focus va sur le premier champ en erreur et rien n'est enregistré.

### Edge Cases

- Fonction AR vide : le site arabe masque la fonction ; le formulaire le signale (point ouvert n° 6).
- Lien au registre facultatif (SPEC 014), affiché sous les autres champs.
- Fiche du registre introuvable ou anonymisée au moment d'enregistrer : erreur sur le champ, rien n'est enregistré.
- Membre introuvable (supprimé ailleurs) : message et lien de retour.
- Modification simultanée : refus avec auteur et heure, bouton « Recharger » (SPEC 007, FR-009).
- Envoi du portrait en cours : « Enregistrer » indisponible. Portrait illisible à l'ouverture : il est conservé.
- Aucun ancien membre : la page le dit.

## Requirements *(mandatory)*

- **FR-001**: Le formulaire DOIT permettre à un administrateur de lier le membre du bureau à sa fiche du registre, de changer ou de retirer ce lien (facultatif).
- **FR-002**: Sur ordinateur, un aperçu DOIT montrer la carte telle qu'elle apparaîtra sur le site (portrait ou initiales, nom, fonctions FR et AR), à jour pendant la saisie.
- **FR-003**: L'ajout et la modification DOIVENT se faire sur une page dédiée (retour ou fil d'Ariane, « Annuler », « Enregistrer »), mobile et ordinateur : portrait facultatif, nom, fonction FR, fonction AR, statut (en modification).
- **FR-004**: La page « Anciens membres » DOIT lister les anciens membres (nom, dernière fonction) et offrir « Réactiver » ; un membre réactivé prend la dernière place.
- **FR-005**: La suppression DOIT être réservée aux administrateurs, demander confirmation, proposer d'abord « Ancien » et être inscrite au journal.
- **FR-006**: Le nom et le numéro de la fiche liée NE DOIVENT être envoyés qu'à un administrateur ; le lien ne sort jamais sur le site public.
- **FR-007**: La suppression ou l'anonymisation d'une fiche du registre DOIT retirer le lien sans modifier le membre du bureau.

### Key Entities

- **Membre du bureau** (SPEC 007) : nom, fonction FR et AR, portrait, statut, ordre ; nouveau : fiche du registre liée (facultative).
- **Fiche du registre** (SPEC 014) : nom, numéro permanent (absent avant la première carte).

## Success Criteria *(mandatory)*

- **SC-001**: Ajouter un membre prend moins de 2 minutes, au téléphone comme sur ordinateur.
- **SC-002**: Aucun défilement horizontal de 360 à 1920 px ; accessibilité sans violation détectée.
- **SC-003**: 100 % des suppressions tentées par un éditeur ou un visiteur sont refusées.
- **SC-004**: Aucune réponse à un éditeur ou au site public ne contient le nom ou le numéro d'une fiche liée.

## Assumptions

- Stockage, validation, droits, journal et site public de la SPEC 007 sont réutilisés.
- La section du site s'appelle « L'équipe » (l'entrée la nomme « Notre équipe ») ; l'aide du statut cite le titre réel.
- Le nom d'un ancien membre ouvre sa page (modification, suppression).
- Le texte alternatif du portrait sur le site est le nom : la page ne demande pas de description d'image.
- La phrase d'exemple de la planche « Anciens » et ses noms ne sont pas repris.
- La barre d'onglets du backoffice reste visible sous la barre « Annuler / Enregistrer » au téléphone (SPEC 016).
- [À CONFIRMER] Années de mandat : à ajouter par une autre spec si le bureau les souhaite.
