# Feature Specification: Publier la transparence

**Feature Branch**: `015.2-publier-transparence`

**Created**: 2026-12-27

**Status**: Clarifiée

**Input**: `docs/specs-input/015.2-publier-transparence/spec-input.md` (enfant de la SPEC 015, US3 et FR-005 ; priorité P2 ; dépend des SPEC 015 et 008.1).

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Publier ou republier le bilan | `BO-Mobile-Transparence` | `BO-PC-Transparence` |

Planches de `docs/design/sources/` vérifiées identiques à l'artifact le 2026-12-27. Les noms, montants et dates dessinés
sont des exemples, jamais recopiés comme contenu.

**Écart à la planche** : les lignes « Donateur, accord reçu » et « accord non reçu » ne sont pas livrées (voir
*Clarifications*).

**Sans planche** : les réglages déjà livrés par la SPEC 015 (postes de dépenses, part pour les élèves, textes FR et AR) et
la dépublication. Dessin à faire valider par le bureau `[À CONFIRMER]`.

## Existant réutilisé

La SPEC 015 a livré, sans planche, l'écran « Synthèse publique » : chiffres calculés, postes de dépenses, textes FR et AR,
retrait d'un bailleur, aperçu, publication figée, dépublication, inscription au journal et section du site. Cette spec
aligne l'écran sur les planches et ajoute : le choix de l'exercice, le résumé de ce qui sera publié, les bailleurs à
cocher, la confirmation, le refus d'un exercice en cours et la garantie de publier les chiffres affichés. Les règles de
calcul et la section du site ne changent pas.

## Clarifications

### Session 2026-12-27

Réponses validées par le porteur de projet :

- Q: La planche cite des donateurs particuliers ayant donné leur accord ; la SPEC 015 (2026-12-11) n'en publie aucun et la caisse n'enregistre ni donateur ni accord. Que livre-t-on ? → A: Les bailleurs seuls. Le site garde « N dons de particuliers », sans nom (sauf un ou deux dons, voir plus bas). Les donateurs avec accord seront repris après la SPEC 013.4, qui doit recueillir cet accord.
- Q: Peut-on publier un exercice en cours (SPEC 015 fonctionnelle : oui, avec « Chiffres provisoires ») ? → A: Non, comme sur la planche : seulement un exercice clôturé, c'est-à-dire dont le 31 août est passé.

Hypothèses retenues, à confirmer à la relecture :

- Q: Un exercice ne compte qu'un ou deux dons : leur total révèle un montant individuel. Que publie-t-on ? → A (utilisateur, 2026-12-27) : leur montant rejoint la catégorie « Autre » et leur nombre n'est pas publié ; à partir de trois dons, la ligne « Don » et le nombre reviennent.
- Q: Que vaut l'« accord » d'un bailleur ? → A: Un bailleur est un organisme dont une subvention a reçu un versement validé sur l'exercice ; il peut être cité, et l'administrateur le décoche s'il ne le souhaite pas. Aucun accord n'est enregistré pour lui.
- Q: Faut-il l'arabe pour publier ? → A: Non (SPEC 015, US6.8) : sans textes arabes complets, seul le site français est mis à jour. La confirmation dit exactement quelles langues seront publiées.
- Q: Le montant de la phrase de résultat se saisit-il ? → A: Non : le montant est calculé, seule la suite de la phrase s'écrit.
- Q: Qu'advient-il si les chiffres changent entre l'affichage et la confirmation ? → A: La publication est refusée et les nouveaux chiffres s'affichent, à vérifier avant de confirmer de nouveau.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Vérifier puis publier le bilan (Priority: P1)

L'administrateur choisit un exercice clôturé, lit ce qui sera publié, confirme, et le site affiche ces chiffres figés.

**Why this priority**: c'est l'objet de la spec ; un chiffre publié par erreur touche la confiance des donateurs.

**Independent Test**: publier un exercice clôturé de chiffres connus, puis comparer l'écran, le site FR et AR, et le journal.

**Acceptance Scenarios**:

1. **Given** un administrateur, **When** il ouvre « Publier la transparence » depuis Rapports, **Then** il voit l'exercice, la date de la version en ligne (ou « Aucune version en ligne »), les ressources par catégorie (montant et part), le total des dépenses, la part pour les élèves et la phrase de résultat.
2. **Given** plusieurs exercices, **When** il en choisit un autre, **Then** tout l'écran suit ; seuls les exercices clôturés peuvent être publiés, et l'écran le dit.
3. **Given** des chiffres vérifiés, **When** il choisit « Publier sur le site », **Then** une confirmation nomme l'exercice, la version remplacée s'il y en a une, les langues publiées et l'inscription au journal ; rien n'est publié avant « Publier » ou « Confirmer ».
4. **Given** la confirmation ouverte, **When** il choisit « Retour », **Then** rien ne change et sa saisie est conservée.
5. **Given** la confirmation ouverte et les deux langues complètes, **When** il confirme, **Then** l'instantané figé remplace le précédent sur le site FR et AR dans la minute, l'écran l'annonce, et le journal indique qui, quoi et quand.
6. **Given** des textes arabes incomplets, **When** il ouvre la confirmation, **Then** elle avertit que seul le site français sera mis à jour et que la section arabe sera masquée.
7. **Given** une opération modifiée depuis l'affichage, **When** il confirme, **Then** rien n'est publié, les nouveaux chiffres s'affichent et un message demande de les vérifier.
8. **Given** des modifications non enregistrées, **When** il choisit « Publier sur le site », **Then** elles sont enregistrées dans la version de travail et la confirmation porte sur les chiffres recalculés ; si l'enregistrement échoue, la confirmation ne s'ouvre pas.

---

### User Story 2 - Choisir les bailleurs cités (Priority: P2)

L'administrateur coche les bailleurs remerciés sur le site.

**Why this priority**: citer un organisme engage le club ; l'absence de choix n'empêche pas de publier.

**Independent Test**: décocher un bailleur, publier, vérifier son absence du site dans les deux langues.

**Acceptance Scenarios**:

1. **Given** un exercice, **When** l'écran s'affiche, **Then** il liste les bailleurs qui ont versé une subvention validée sur cet exercice, chacun avec une case, cochée par défaut.
2. **Given** un bailleur décoché, **When** le bilan est publié, **Then** son nom et son logo n'apparaissent nulle part dans la version publiée.
3. **Given** aucun bailleur sur l'exercice, **When** l'écran s'affiche, **Then** il dit qu'aucun bailleur ne peut être cité ; la publication reste possible.
4. **Given** des dons de particuliers, **When** l'écran ou le site s'affiche, **Then** seul leur nombre apparaît, jamais un nom, et l'écran le rappelle ; avec un ou deux dons, le nombre n'apparaît pas non plus et l'écran dit qu'ils sont comptés avec « Autre ».

---

### User Story 3 - Régler et retirer la synthèse (Priority: P3)

L'administrateur garde les réglages de la SPEC 015 et peut retirer le bilan du site.

**Why this priority**: déjà livré ; il faut seulement ne rien perdre en changeant d'écran.

**Independent Test**: modifier un poste et un texte, ouvrir l'aperçu, publier, dépublier.

**Acceptance Scenarios**:

1. **Given** l'écran, **When** il ouvre les réglages, **Then** il peut modifier les postes de dépenses, les catégories pour les élèves et les textes FR et AR ; les manques sont signalés `[À CONFIRMER]`.
2. **Given** des réglages enregistrés, **When** il ouvre « Aperçu sur le site », **Then** la section s'affiche avec la version de travail et le bandeau « Aperçu — non publié ».
3. **Given** un bilan publié, **When** il choisit « Dépublier » et confirme, **Then** la section quitte le site dans la minute et le journal l'indique.

### Edge Cases

- Exercice en cours : consultable et réglable, publication refusée avec la raison, y compris hors de l'écran.
- Exercice en cours publié avant cette spec : la version en ligne reste et peut être dépubliée ; elle ne peut pas être republiée avant la clôture.
- Exercice sans opération : publication refusée avec la raison.
- Aucun exercice clôturé : l'écran le dit et ne propose pas de publier.
- Exercice publié plus ancien que celui en ligne : la confirmation avertit que le site continuera d'afficher le plus récent.
- Résultat nul ou négatif : la phrase prévue pour ce cas remplace le montant restant.
- Textes français incomplets : publication refusée, les champs manquants sont nommés.
- Deux administrateurs en même temps : la seconde publication est refusée avec « Rechargez » ; double clic : une seule publication.
- Réseau coupé pendant la confirmation : un message le dit et la saisie est conservée.
- Dépenses nulles : la part pour les élèves affiche 0 %, sans erreur.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Aucun montant individuel de don, aucun nom de particulier, justificatif, coordonnée ni solde de compte NE DOIT être publié. Quand l'exercice compte un ou deux dons, leur montant DOIT être ajouté à « Autre » et leur nombre NE DOIT PAS être publié ; l'écran le dit à l'administrateur. Limite acceptée : sans autre recette « Autre », cette ligne vaut le montant des dons, sans les désigner comme tels.
- **FR-002**: L'écran DOIT montrer, pour l'exercice choisi, la version en ligne et tout ce qui sera publié : ressources, dépenses, part pour les élèves, phrase de résultat, bailleurs cités et nombre de dons (ou, pour un ou deux dons, leur regroupement avec « Autre »).
- **FR-003**: Seul un exercice clôturé (31 août passé) et ayant au moins une opération DOIT pouvoir être publié ; le système DOIT refuser les autres, quel que soit le chemin employé.
- **FR-004**: La publication DOIT exiger une confirmation qui nomme l'exercice, la version remplacée et les langues réellement publiées.
- **FR-005**: Le système DOIT publier exactement les chiffres et bailleurs affichés à la confirmation ; s'ils ont changé, il DOIT refuser et présenter les nouveaux.
- **FR-006**: Seuls les bailleurs ayant une recette de subvention validée sur l'exercice DOIVENT pouvoir être cités ; l'administrateur DOIT pouvoir décocher chacun d'eux.
- **FR-007**: La version publiée DOIT être figée et remplacer la précédente du même exercice, dans la minute, pour chaque langue complète.
- **FR-008**: Chaque publication, republication et dépublication DOIT être inscrite au journal : auteur, exercice, langues et date.
- **FR-009**: Seul un administrateur DOIT pouvoir modifier, publier ou dépublier. Le trésorier voit l'état du bilan dans Rapports ; un éditeur est refusé (403), une requête sans session aussi (401).
- **FR-010**: Les réglages, l'aperçu et la dépublication de la SPEC 015 DOIVENT rester disponibles depuis cet écran, au téléphone comme sur ordinateur.
- **FR-011**: L'écran DOIT suivre les deux planches ; sur ordinateur, il DOIT tenir sans défilement de page de 1180 × 760 à 1920 × 1080, et sans défilement horizontal de 360 à 1920 px.

### Key Entities

- **Synthèse publique** (SPEC 015) : une par exercice ; version de travail et version publiée figée. Aucune donnée nouvelle sur les donateurs.
- **Bailleur citable** : organisme déduit des subventions de l'exercice ; cité ou non.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un administrateur vérifie et publie un bilan déjà réglé en moins de 1 minute, au téléphone comme sur ordinateur.
- **SC-002**: Les chiffres du site sont identiques à ceux confirmés dans 100 % des publications testées.
- **SC-003**: Aucune page ni réponse publique ne contient un nom de particulier, un montant désigné comme celui d'un don individuel ou un bailleur décoché (test automatisé).
- **SC-004**: 100 % des tentatives de publier un exercice en cours, ou sans être administrateur, sont refusées.
- **SC-005**: 100 % des publications, republications et dépublications figurent au journal.

## Assumptions

- « Bilan » (planches) et « synthèse publique » (SPEC 015) désignent le même objet ; l'écran emploie « bilan ».
- La clôture d'un exercice se déduit de la date ; il n'y a pas d'acte de clôture (décision n° 28 de la SPEC 015).
- Le site montre toujours la synthèse de l'exercice publié le plus récent.

## Dependencies

- SPEC 015 et 015.1 (calculs, subventions, publication), SPEC 008.1 (section arabe), SPEC 007 (logos), SPEC 011.1 (journal).
- SPEC 013.4, non livrée : condition d'une future citation des donateurs ; ne bloque pas cette spec.
