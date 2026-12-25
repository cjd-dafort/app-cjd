# Feature Specification: Créer et suivre une subvention

**Feature Branch**: `015.1-subvention`

**Created**: 2026-12-25

**Status**: Clarifiée

**Input**: `docs/specs-input/015.1-subvention/spec-input.md` (enfant de la SPEC 015, US2 et FR-004 ; priorité P1 ; dépend des SPEC 015 et 007).

## Maquettes de référence *(mandatory for UI features)*

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Nouvelle subvention, modification | `BO-Mobile-Subvention-Form` | `BO-PC-Subvention-Form` |
| Fiche d'une subvention | `BO-Mobile-Subvention` | `BO-PC-Subvention` |

Planches lues dans l'artifact le 2026-12-25. Les bailleurs, montants et opérations dessinés sont des exemples, jamais
recopiés comme contenu.

**Sans planche** : le choix des opérations ouvert par « Rattacher ». Il reprend les motifs des listes de la caisse et
existe dans les deux formats ; dessin à faire valider par le bureau `[À CONFIRMER]`.

## Existant réutilisé

La SPEC 015 a livré, sans planche : la saisie d'une subvention, sa convention privée, sa clôture, sa suppression sans
opération rattachée, son rapport à l'écran, un export CSV, une version imprimable et le rattachement depuis le détail
d'une opération. Cette spec aligne ces écrans sur les planches et ajoute : l'objet en arabe, le statut « Accordée », le
bailleur choisi parmi les partenaires, le rattachement de plusieurs opérations depuis la fiche, l'avertissement sur le
montant reçu, et de vrais fichiers PDF et Excel. Les règles de calcul de la SPEC 015 ne changent pas.

## Clarifications

### Session 2026-12-25 (réponses recommandées, hypothèses à confirmer)

- Q: Quel écran ouvre « Rattacher » (point ouvert de l'entrée) ? → A: Une liste à cocher des opérations rattachables, avec recherche et filtres ; plusieurs opérations sont rattachées en une fois. Pas de planche : motifs de la caisse.
- Q: L'avertissement de dépassement se mesure-t-il au montant reçu (FR-001 de l'entrée, planche) ou accordé (SPEC 015, US2.3) ? → A: Les deux, avec des messages distincts : dépenser plus que le reçu est une avance du club, dépenser plus que l'accordé ne sera pas remboursé.
- Q: « PDF et Excel » : impression du navigateur et CSV (SPEC 015), ou vrais fichiers ? → A: Vrais fichiers PDF et Excel pour ce rapport, demandés par l'entrée et par la planche ; ils remplacent ici l'impression et le CSV. Les autres rapports de la SPEC 015 ne changent pas.
- Q: Que signifie « Accordée » face à « En cours » ? → A: « Accordée » : promise, pas encore démarrée ; « En cours » : utilisée. Le trésorier choisit le statut, rien ne change tout seul. Une nouvelle subvention est « Accordée » par défaut. Les deux figurent dans la liste par défaut et acceptent des opérations.
- Q: L'objet en arabe est-il obligatoire ? → A: Non. Les subventions déjà saisies n'en ont pas ; s'il manque, la fiche affiche `[À CONFIRMER]`.
- Q: Comment numéroter les justificatifs (« J-01 » sur la planche) ? → A: Dans l'ordre des dates des dépenses de la subvention, avec le même numéro à l'écran, en PDF et en Excel. Rattacher une dépense plus ancienne décale les numéros ; l'Excel porte aussi la référence permanente.
- Q: Que deviennent la référence de convention, l'action concernée et la suppression, absentes des planches ? → A: Elles sont conservées (SPEC 015, FR-004 et FR-015), placées après les champs dessinés.
- Q: Quelles données personnelles le rapport remis au bailleur peut-il contenir ? → A: Date, libellé, catégorie, montant, statut et numéro du justificatif. Ni bénéficiaire, ni auteur de la saisie, ni fichier de justificatif ; un rappel invite à relire les libellés avant l'envoi (constitution VII).
- Q: Une opération datée hors de la période de la subvention peut-elle être rattachée ? → A: Oui, un versement arrive souvent avant ou après ; elle porte la mention « Hors période » dans la liste de choix.
- Q: Quelles dépenses reçoivent un numéro de justificatif ? → A: Toutes les dépenses listées qui ont un justificatif, quel que soit leur statut ; à date égale, l'ordre d'enregistrement départage. Une dépense sans justificatif ne consomme pas de numéro.
- Q: Combien d'opérations peut-on rattacher en une fois ? → A: 100 au plus ; au-delà, l'écran demande de confirmer en plusieurs fois.
- Q: Que se passe-t-il quand on clôture ou rouvre par le champ « Statut » ? → A: Le même effet et la même trace que les boutons de la SPEC 015, qu'il remplace ; les rattachements existants sont gardés.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Enregistrer une subvention (Priority: P1)

Le trésorier saisit une subvention obtenue par le club, en liant le bailleur à un partenaire existant ou en écrivant son
nom, puis arrive directement sur sa fiche.

**Why this priority**: sans subvention enregistrée, aucun suivi ni compte rendu n'est possible.

**Independent Test**: créer une subvention liée à un partenaire, puis une autre avec un bailleur libre ; chaque fiche
s'ouvre avec les valeurs saisies.

**Acceptance Scenarios**:

1. **Given** le formulaire « Nouvelle subvention », **When** j'enregistre un bailleur, un objet FR et AR, un montant accordé, une période, un statut et une convention facultative, **Then** la fiche de la subvention s'ouvre avec ces valeurs.
2. **Given** la liste des bailleurs, **When** je choisis un partenaire, **Then** son nom devient celui du bailleur et son logo figure dans le rapport ; **When** je choisis « Autre bailleur… », **Then** un champ me demande son nom.
3. **Given** une saisie incomplète ou incohérente (bailleur, objet FR, montant, dates), **When** j'enregistre, **Then** rien n'est créé, chaque erreur s'affiche sous son champ et ma saisie est conservée.
4. **Given** une subvention existante, **When** je touche « Modifier », **Then** le même formulaire s'ouvre prérempli ; après l'enregistrement je reviens à la fiche.

---

### User Story 2 - Suivre la subvention sur sa fiche (Priority: P1)

Le trésorier voit d'un coup d'œil où en est la subvention et quelles opérations la composent.

**Why this priority**: c'est la réponse à la question du bailleur « qu'avez-vous fait de notre argent ? ».

**Independent Test**: sur une subvention de 500 000 MRU avec une recette de 250 000 et une dépense de 80 000 validées,
la fiche affiche accordé 500 000, reçu 250 000, dépensé 80 000, reste 170 000 et « 32 % du reçu dépensé ».

**Acceptance Scenarios**:

1. **Given** une subvention, **When** j'ouvre sa fiche, **Then** je vois accordé, reçu, dépensé, reste et le pourcentage du reçu dépensé, puis le bailleur, l'objet FR et AR, la période et le statut.
2. **Given** des opérations rattachées, **When** je lis la fiche, **Then** « Recettes reçues · N » et « Dépenses financées · N » les listent par date avec leur montant ; chaque dépense porte le numéro de son justificatif, qui l'ouvre, ou « Sans justificatif ».
3. **Given** des dépenses comptées supérieures au montant reçu, **When** j'ouvre la fiche, **Then** un avertissement indique le montant du dépassement ; un second message distinct apparaît si elles dépassent aussi le montant accordé.

---

### User Story 3 - Rattacher des opérations depuis la fiche (Priority: P1)

Le trésorier coche les recettes et les dépenses de la caisse qui concernent la subvention, sans ouvrir chaque opération.

**Why this priority**: les chiffres de la fiche dépendent entièrement des rattachements.

**Independent Test**: depuis une fiche vide, rattacher une recette et deux dépenses en une fois ; les chiffres, les listes
et l'historique de chaque opération sont à jour.

**Acceptance Scenarios**:

1. **Given** une subvention non clôturée, **When** je touche « Rattacher », **Then** je vois les recettes et les dépenses rattachables, d'abord celles de la période de la subvention ; je peux chercher par libellé, filtrer par type et élargir à toutes les dates.
2. **Given** plusieurs opérations cochées, **When** je confirme, **Then** toutes sont rattachées, la fiche se met à jour et chaque rattachement est tracé ; leur montant, date, compte, catégorie, justificatif et action liée ne changent pas.
3. **Given** une opération cochée devenue non rattachable entre-temps, **When** je confirme, **Then** aucune n'est rattachée et un message nomme celle qui pose problème.
4. **Given** une subvention clôturée, **When** j'ouvre sa fiche, **Then** « Rattacher » n'est pas proposé.

---

### User Story 4 - Remettre le rapport au bailleur (Priority: P1)

Le trésorier télécharge un rapport présentable en PDF et un classeur Excel à joindre à son compte rendu.

**Why this priority**: c'est l'objectif de la spec : rendre compte au bailleur.

**Independent Test**: exporter la subvention de la US2 dans les deux formats ; les montants, opérations et numéros de
justificatifs sont ceux de la fiche.

**Acceptance Scenarios**:

1. **Given** une fiche, **When** je touche « Rapport PDF », **Then** je télécharge un PDF contenant le logo du partenaire s'il existe, l'en-tête de la subvention, les chiffres, les recettes, les dépenses avec le numéro de leur justificatif et les totaux par catégorie.
2. **Given** une fiche, **When** je touche « Excel », **Then** je télécharge un classeur contenant les mêmes chiffres et opérations, avec des montants et des dates exploitables dans un tableur.
3. **Given** l'un des deux exports, **When** il est produit, **Then** il est inscrit au journal d'activité ; si la production échoue, un message l'indique et la fiche reste ouverte.

### Edge Cases

- Rien reçu : le pourcentage affiche 0 % ; toute dépense comptée déclenche l'avertissement.
- Plus de 100 % du reçu dépensé : la barre reste pleine, le texte donne le vrai pourcentage et « Reste » est négatif.
- Opération à valider, rejetée ou annulée déjà rattachée : listée avec son statut, exclue des totaux.
- Transfert, contre-passation, opération rejetée ou annulée : jamais proposés au rattachement ; une dépense à valider l'est.
- Opération datée hors de la période : rattachable, signalée « Hors période ».
- Opération déjà rattachée à une autre subvention : non proposée ; le changement se fait depuis le détail de l'opération.
- Partenaire masqué depuis : il reste lié et la subvention reste modifiable. Partenaire supprimé : son nom reste, sans logo.
- Subvention enregistrée mais envoi de la convention échoué : la subvention est conservée, l'écran le dit et permet de réessayer sans créer de doublon.
- Convention qui n'est pas un PDF ou dépasse 15 Mo : refusée avec un message.
- Subvention modifiée par une autre personne : l'enregistrement est refusé avec « Rechargez » (SPEC 015).
- Aucune opération rattachée : chaque liste l'indique ; les exports restent possibles.
- Texte arabe dans le PDF : lettres liées et sens de lecture corrects.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Un avertissement DOIT s'afficher sur la fiche quand les dépenses comptées dépassent le montant reçu, avec le montant du dépassement ; un message distinct DOIT signaler le dépassement du montant accordé.
- **FR-002**: Le formulaire DOIT permettre de saisir le bailleur (partenaire ou nom libre), l'objet FR (obligatoire) et AR (facultatif), le montant accordé en MRU entiers, le début, la fin, le statut et une convention PDF facultative ; il conserve la référence de convention et l'action concernée, facultatives.
- **FR-003**: Une subvention liée à un partenaire DOIT porter le nom de ce partenaire et, s'il existe, son logo dans le rapport PDF.
- **FR-004**: Le statut DOIT être « Accordée », « En cours » ou « Clôturée ». Les subventions existantes gardent le leur. La liste par défaut réunit « Accordée » et « En cours ».
- **FR-005**: Après une création ou une modification réussie, la fiche de la subvention DOIT s'ouvrir.
- **FR-006**: La fiche DOIT montrer les chiffres, les informations, les recettes et les dépenses rattachées ; elle garde le montant à recevoir et les dépenses par catégorie de la SPEC 015.
- **FR-007**: Les justificatifs des dépenses DOIVENT être numérotés J-01, J-02… par ordre de date ; le numéro est identique à l'écran, en PDF et en Excel et ouvre le justificatif depuis la fiche. Une dépense sans justificatif n'a pas de numéro.
- **FR-008**: La fiche DOIT permettre de rattacher jusqu'à 100 opérations en une fois, toutes ou aucune, sans modifier les opérations ni leur action liée ; chaque rattachement DOIT être tracé (SPEC 015, FR-005).
- **FR-009**: Seules les recettes et les dépenses validées ou à valider, sans autre subvention, DOIVENT être rattachables depuis la fiche, et seulement si la subvention n'est pas clôturée.
- **FR-010**: Le rapport DOIT être téléchargeable en PDF et en Excel avec les mêmes chiffres que la fiche ; chaque export DOIT être inscrit au journal d'activité. Il NE DOIT contenir ni bénéficiaire, ni auteur de saisie, ni fichier de justificatif, et la fiche DOIT rappeler de relire les libellés avant l'envoi.
- **FR-011**: Les écrans, les exports et les données DOIVENT être réservés aux trésoriers et aux administrateurs (401 sans session, 403 pour un éditeur) ; la convention reste dans l'espace privé.
- **FR-012**: Toute création, modification, changement de statut ou suppression DOIT rester inscrite au journal, objet AR et statut compris.
- **FR-013**: Une subvention sans opération rattachée DOIT rester supprimable, après confirmation ; sinon elle se clôture.

### Key Entities

- **Subvention** (étendue) : bailleur, partenaire facultatif, objet FR et AR, montant accordé, période, statut, référence et fichier de convention, action facultative.
- **Rattachement** (existant) : lien entre une opération, une subvention et/ou une action, avec son historique.
- **Rapport de subvention** (calculé) : chiffres, recettes, dépenses avec justificatifs numérotés, totaux par catégorie.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Le trésorier enregistre une subvention en moins de 2 minutes, au téléphone comme sur ordinateur.
- **SC-002**: Rattacher 10 opérations depuis la fiche prend moins de 1 minute.
- **SC-003**: Sur un même jeu d'opérations, la fiche, le PDF et l'Excel donnent des montants et des numéros identiques dans 100 % des cas (contrôle automatisé).
- **SC-004**: Le rapport est obtenu en un geste depuis la fiche et en moins de 5 secondes pour 200 opérations.
- **SC-005**: 100 % des accès sans session ou par un éditeur sont refusés ; 100 % des exports et rattachements figurent au journal.
- **SC-006**: Les parcours passent au téléphone et sur ordinateur, sans défilement horizontal de 360 à 1920 px.

## Assumptions

- Le backoffice et le rapport sont en français ; l'objet arabe y figure en plus quand il est saisi.
- Le retrait d'un rattachement se fait depuis le détail de l'opération, comme en SPEC 015.
- L'écran « Rapports » et la page publique « Transparence » ne sont pas redessinés ici (SPEC 015 et 015.2) ; seule la liste des subventions y reçoit le nouveau statut.
- Aucun modèle de rapport imposé par un bailleur n'est connu : le PDF est générique.

## Dependencies

- SPEC 015 (subventions, rattachements, calculs), SPEC 007 et 007.2 (partenaires et logos), SPEC 013 et 013.2 (caisse, ouverture des justificatifs), SPEC 003 (espace privé), SPEC 011.1 (journal d'activité).
