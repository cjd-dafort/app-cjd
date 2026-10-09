# Feature Specification: Page d'accueil — accroche

**Feature Branch**: `004-page-accueil`

**Created**: 2026-10-09

**Status**: Draft

**Input**: User description: "docs/specs-input/004-page-accueil/spec-input.md (SPEC 004 — priorité P1, dépend des SPEC 001 et 003)"

## Clarifications

### Session 2026-10-09

- Q: Que voit un visiteur du site arabe à la place d'un champ arabe vide (titre, introduction, libellé de bouton) après une publication à l'arabe incomplet ? → A: Un repère provisoire visible (`[À CONFIRMER]`) pour chaque champ vide, boutons compris, jamais le texte français ni un masquage.
- Q: Que se passe-t-il quand deux administrateurs modifient l'accroche en même temps ? → A: L'enregistrement du second est refusé avec un message l'invitant à recharger la page ; rien n'est écrasé.
- Q: Que se passe-t-il quand on modifie la description ou le recadrage de la photo déjà publiée ? → A: Ces deux réglages appartiennent au média (SPEC 003) et prennent effet sur le site tout de suite, sans « Publier » : dérogation assumée au principe VI, signalée à l'écran et tracée au journal des médias. Changer de photo, en revanche, suit le cycle Enregistrer / Publier.
- Q: Que faut-il au minimum pour publier l'accroche ? → A: Tous les champs français (titre, introduction, deux libellés de boutons) et la photo avec ses descriptions FR et AR ; seuls les champs arabes de texte peuvent rester incomplets (avertissement). Le mot mis en valeur reste facultatif.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Modifier l'accroche en FR et AR (Priority: P1)

Un administrateur modifie le titre, le texte d'introduction et les libellés des deux boutons de l'accroche (le bandeau d'ouverture de la page d'accueil), en français et en arabe, puis la met en ligne quand il est satisfait.

**Why this priority**: l'accroche est la première chose que voit un visiteur ; elle doit pouvoir changer sans intervention technique, et sans que le site bouge tant que le bureau n'a pas validé (constitution, principe VI).

**Independent Test**: changer le titre FR, publier, voir le nouveau titre en haut du site FR.

**Acceptance Scenarios**:

1. **Given** l'écran de l'accroche ouvert, **When** je modifie le titre, le mot mis en valeur, le texte d'introduction ou les libellés des boutons et clique « Enregistrer », **Then** la version de travail est sauvegardée et le site public ne change pas.
2. **Given** une version de travail enregistrée, **When** je clique « Publier », **Then** le site public affiche la nouvelle accroche dans la minute.
3. **Given** une version de travail enregistrée, **When** je clique « Aperçu », **Then** j'ouvre la page d'accueil avec la version de travail, signalée par un bandeau « Aperçu — non publié ».
4. **Given** une version de travail non publiée, **When** un visiteur ouvre le site, **Then** il voit la version publiée, jamais la version de travail.
5. **Given** un lien d'aperçu modifié, tronqué ou expiré, ou une page d'accueil ouverte sans lien d'aperçu, **When** la page s'affiche, **Then** elle montre la version publiée, sans bandeau et sans message d'erreur.
6. **Given** un lien d'aperçu valide délivré à un administrateur, **When** une autre personne l'ouvre avant son expiration, **Then** elle voit la version de travail : l'autorisation est portée par le lien, qui n'est donc à partager qu'avec soin (durée courte, lecture seule).

---

### User Story 2 - Mettre un mot en valeur (Priority: P1)

Un administrateur choisit un mot du titre qui s'affiche en or, pour donner du relief à l'accroche, indépendamment en français et en arabe.

**Why this priority**: c'est un élément visuel central de la maquette ; une erreur de saisie ne doit jamais produire un titre bancal en ligne.

**Independent Test**: saisir « réussir » comme mot mis en valeur dans un titre qui le contient, publier, voir ce mot en or sur le site.

**Acceptance Scenarios**:

1. **Given** le mot « réussir » saisi comme mot mis en valeur et présent dans le titre FR, **When** le site affiche l'accroche, **Then** ce mot apparaît en or dans le titre, le reste du titre gardant sa couleur normale.
2. **Given** un mot mis en valeur absent du titre (tel quel, lettre pour lettre), **When** j'enregistre, **Then** le message « Doit apparaître tel quel dans le titre » s'affiche à côté du champ et la publication est bloquée.
3. **Given** un mot mis en valeur laissé vide, **When** je publie, **Then** le titre s'affiche en entier sans mise en valeur.
4. **Given** un mot qui apparaît plusieurs fois dans le titre, **When** le site affiche l'accroche, **Then** seule la première occurrence est mise en valeur.

---

### User Story 3 - Changer la photo principale (Priority: P1)

Un administrateur remplace la photo de l'accroche et renseigne sa description en français et en arabe.

**Why this priority**: la photo porte l'identité visuelle de la page ; sa description (texte alternatif) est une exigence d'accessibilité, pas une option.

**Independent Test**: remplacer la photo, saisir les deux descriptions, publier, voir la nouvelle photo sur le site.

**Acceptance Scenarios**:

1. **Given** l'écran de l'accroche ouvert, **When** je remplace la photo, **Then** j'utilise le sélecteur de médias de la SPEC 003 au format 3:2, avec une description FR et AR obligatoire.
2. **Given** une photo sans description FR ou sans description AR, **When** je publie, **Then** la publication est refusée avec un message indiquant la description manquante ; l'enregistrement de la version de travail reste possible (FR-017).
3. **Given** une nouvelle photo choisie mais non publiée, **When** un visiteur ouvre le site, **Then** il voit encore l'ancienne photo.

---

### User Story 4 - Savoir où en est l'accroche (Priority: P2)

Un administrateur voit en un coup d'œil si l'accroche en ligne est à jour, qui l'a modifiée en dernier et quand, et si la version arabe est complète.

**Why this priority**: évite de croire qu'une modification est en ligne alors qu'elle ne l'est pas ; aide à passer d'un membre du bureau à l'autre.

**Independent Test**: enregistrer une modification sans publier ; l'écran affiche « Modifications non publiées », la date et l'auteur.

**Acceptance Scenarios**:

1. **Given** une accroche jamais publiée, **When** j'ouvre l'écran, **Then** l'état affiché est « Brouillon ».
2. **Given** une accroche publiée sans modification depuis, **When** j'ouvre l'écran, **Then** l'état affiché est « Publié ».
3. **Given** une version de travail différente de la version publiée, **When** j'ouvre l'écran, **Then** l'état affiché est « Modifications non publiées ».
4. **Given** n'importe quel état, **When** j'ouvre l'écran, **Then** la date et l'auteur de la dernière modification sont affichés.
5. **Given** des champs arabes vides alors que leurs équivalents français sont remplis, **When** je clique « Publier », **Then** un avertissement liste les champs arabes vides ; je peux confirmer et publier quand même, ou revenir les compléter.
6. **Given** un enregistrement ou une publication, **When** il est validé, **Then** une entrée est ajoutée au journal d'activité (auteur, action, horodatage).
7. **Given** une accroche jamais publiée, **When** j'ouvre l'écran, **Then** un message m'indique que le site affiche encore des repères provisoires à la place de l'accroche (principe « rien d'inventé »).

---

### Edge Cases

- **Texte d'introduction trop long** : au-delà de 220 caractères, le compteur passe au rouge et l'enregistrement est refusé. Mêmes règles, avec leur limite, pour le titre (90) et les libellés des boutons (24).
- **Version AR incomplète à la publication** : un avertissement liste les champs vides ; la publication reste possible. Sur le site AR, chaque champ AR vide (y compris le libellé d'un bouton) affiche son repère provisoire visible ; il n'est jamais masqué ni remplacé par le texte français.
- **Liens des boutons fixes** : les boutons mènent toujours vers « Nous soutenir » et « Contact » ; seuls leurs libellés se modifient. Un libellé français vide n'est pas publiable ; un libellé arabe vide l'est (repère visible sur le site AR).
- **Mot mis en valeur et modification du titre** : si l'on change le titre après avoir saisi le mot, la règle « Doit apparaître tel quel dans le titre » est revérifiée à l'enregistrement et à la publication.
- **Sensibilité à la casse et aux espaces** : le mot doit correspondre exactement (casse et diacritiques compris) ; les espaces en début et fin de saisie sont ignorés. Pour l'arabe, la correspondance se fait sur le texte tel que saisi (voyelles brèves comprises).
- **Texte contenant du balisage** : le contenu saisi est affiché comme du texte brut, jamais interprété comme du balisage.
- **Éditeur** : un Éditeur n'a pas accès à l'écran et n'en voit pas les valeurs (réponse « Accès réservé aux administrateurs »).
- **Modifications simultanées** : si deux administrateurs modifient la version de travail en même temps, l'enregistrement du second est refusé avec un message l'invitant à recharger, afin de ne rien écraser silencieusement.
- **Aperçu et publication** : l'aperçu reflète la version de travail enregistrée. Si le formulaire contient des modifications non enregistrées au moment du clic sur « Aperçu » ou « Publier », l'écran les enregistre d'abord ; si l'enregistrement est refusé (champ invalide, conflit), l'aperçu ou la publication ne s'ouvre pas et les erreurs s'affichent.
- **Photo supprimée ou introuvable** : le site affiche l'emplacement de repli prévu par la SPEC 003, pas d'image cassée.
- **Publication incomplète en français** : le bouton « Publier » est refusé et liste les champs français ou la photo manquants (FR-017).
- **Photo déjà en ligne modifiée** : la description (FR ou AR) et le recadrage de la photo publiée se modifient depuis le sélecteur et s'appliquent au site tout de suite, sans « Publier » (au plus 60 secondes). L'écran prévient avant la modification (« Cette photo est en ligne : les changements s'appliquent tout de suite »). Retirer la description FR ou AR d'une photo en ligne la laisse en ligne avec le repère de description manquante.
- **Première mise en ligne** : tant que rien n'est publié, le site affiche des repères provisoires `[À CONFIRMER]` à la place de l'accroche (principe « rien d'inventé »).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Seul un administrateur DOIT pouvoir consulter et modifier l'accroche ; un Éditeur ou un visiteur non connecté DOIT être refusé.
- **FR-002**: L'accroche DOIT comporter, en français et en arabe : un titre (90 caractères au plus), un mot mis en valeur, un texte d'introduction (220 au plus), un libellé de bouton principal (24 au plus) et un libellé de bouton secondaire (24 au plus) ; plus une photo, avec sa description en français et en arabe.
- **FR-003**: L'accroche DOIT suivre le cycle de publication transverse : « Enregistrer » sauvegarde la version de travail sans modifier le site ; « Aperçu » montre la version de travail ; « Publier » remplace la version publiée par la version de travail, de façon atomique.
- **FR-004**: L'écran DOIT afficher l'état « Brouillon » (jamais publié), « Publié » ou « Modifications non publiées », ainsi que la date et l'auteur de la dernière modification. Tant que l'accroche n'a jamais été publiée, l'écran DOIT signaler que le site affiche des repères provisoires.
- **FR-005**: L'aperçu DOIT afficher la page d'accueil réelle avec la version de travail, sous un bandeau « Aperçu — non publié ». Seul un administrateur connecté DOIT pouvoir obtenir un lien d'aperçu ; ce lien DOIT expirer au bout d'un court délai, donner un accès en lecture seule à la version de travail de l'accroche et rester sans effet s'il est modifié ou expiré.
- **FR-006**: Le mot mis en valeur DOIT apparaître tel quel dans le titre de sa langue ; sinon l'enregistrement est refusé avec le message « Doit apparaître tel quel dans le titre ». Sur le site, seule la première occurrence est mise en valeur, en or.
- **FR-007**: Un texte dépassant la limite de son champ DOIT être refusé à l'enregistrement, un compteur de caractères visible signalant le dépassement.
- **FR-008**: La photo DOIT être choisie avec le sélecteur de médias de la SPEC 003, au format 3:2, avec une description française et une description arabe obligatoires.
- **FR-009**: À la publication, le système DOIT signaler les champs arabes vides alors que leur équivalent français est rempli, sans empêcher la publication.
- **FR-010**: Les liens des deux boutons DOIVENT rester fixes (« Nous soutenir » et « Contact ») ; aucun écran ne permet de les changer.
- **FR-011**: Le site public DOIT afficher uniquement la version publiée, dans la langue demandée, et refléter une publication au plus 60 secondes après le clic sur « Publier ».
- **FR-012**: Un champ obligatoire vide dans la langue affichée DOIT produire sur le site un repère provisoire visible, jamais le texte de l'autre langue ni une valeur inventée.
- **FR-013**: Chaque enregistrement et chaque publication DOIT être inscrit au journal d'activité (auteur, action, horodatage).
- **FR-014**: L'enregistrement DOIT être atomique : si un champ est invalide, rien n'est modifié et chaque erreur apparaît à côté du champ concerné, sans perte du reste de la saisie.
- **FR-018**: Quand la photo choisie dans la version de travail est aussi celle de la version publiée, l'écran DOIT avertir que la modification de sa description ou de son recadrage prend effet sur le site sans publication. Ce comportement est une dérogation assumée au principe VI de la constitution ; il ne concerne que la description et le recadrage, jamais le choix de la photo.
- **FR-015**: Les textes saisis DOIVENT être affichés comme du texte brut sur le site et dans l'aperçu ; les caractères de contrôle et les caractères invisibles qui inversent le sens d'écriture DOIVENT être refusés à l'enregistrement.
- **FR-016**: Si la version de travail a été modifiée par un autre administrateur depuis son chargement, l'enregistrement ou la publication DOIT être refusé avec un message invitant à recharger la page ; aucune modification n'est écrasée.
- **FR-017**: La publication DOIT être refusée, avec la liste des champs manquants, tant que le titre, le texte d'introduction et les deux libellés de boutons français ne sont pas renseignés ou qu'aucune photo n'est choisie. Le mot mis en valeur est facultatif ; l'enregistrement de la version de travail reste possible avec des champs vides.

### Key Entities *(include if feature involves data)*

- **Accroche** (une seule pour tout le site) : version publiée et version de travail, chacune composée des champs français / arabe (titre, mot mis en valeur, texte d'introduction, libellés des deux boutons) et de la photo avec ses descriptions FR / AR ; statut (brouillon, publié, modifications non publiées) ; auteur et date de dernière modification ; auteur et date de dernière publication.
- **Photo de l'accroche** : média de la SPEC 003, emplacement « accroche », cadrage 3:2.
- **Entrée du journal** : trace d'un enregistrement ou d'une publication, rattachée au journal d'activité de la SPEC 001.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un administrateur modifie et publie l'accroche depuis un téléphone en moins de 3 minutes.
- **SC-002**: 100 % des publications sont visibles sur le site public en moins de 60 secondes.
- **SC-003**: Une modification enregistrée mais non publiée n'est jamais visible par un visiteur (0 cas sur l'ensemble des tests).
- **SC-004**: Un mot mis en valeur absent du titre n'est jamais publié (0 cas) ; l'administrateur voit l'erreur sans perdre le reste de sa saisie.
- **SC-005**: Un Éditeur ne peut ni lire ni modifier l'accroche, ni par l'interface ni par l'API.
- **SC-006**: 100 % des enregistrements et publications laissent une entrée dans le journal d'activité.
- **SC-007**: Lorsque la version arabe est incomplète, 100 % des champs vides sont listés dans l'avertissement de publication.

## Assumptions

- Les SPEC 001 (authentification, rôles, tableau de bord, journal d'activité) et 003 (sélecteur de médias, emplacement « accroche » au format 3:2, descriptions FR/AR) sont livrées ; cette spec s'appuie sur elles sans les redéfinir.
- Comme dans les SPEC 001 à 003, l'interface d'administration est en français seulement ; l'arabe n'y concerne que les valeurs saisies.
- Le périmètre se limite à l'accroche (bandeau d'ouverture). Les autres blocs de la page d'accueil (constat, actions, actualités, don, contact) relèvent des SPEC 005 à 009 ; cette spec fournit le rendu de l'accroche et son intégration en tête de la page d'accueil.
- Les noms de statut visibles dans l'interface sont « Brouillon », « Publié » et « Modifications non publiées ». Le statut « Programmé » du modèle transverse ne concerne que les actualités.
- Le calcul de complétude de la traduction (champs AR remplis / champs FR remplis) suit le modèle transverse et alimente l'avertissement de publication.
- Le lien d'aperçu est réservé aux administrateurs connectés et valable quelques minutes ; sa durée exacte est fixée au plan.
- Les libellés des boutons n'ont aucune valeur par défaut : tant qu'un libellé n'est pas saisi, il s'affiche comme repère provisoire. Les exemples de la maquette (« Faire un don », « Devenir bénévole ») ne sont que des exemples.
- Le contenu de départ (titre, introduction, photo) n'est pas inventé : il est saisi par le bureau, et la page affiche des repères `[À CONFIRMER]` tant qu'il manque.
- La publication de l'accroche n'a pas d'étape de programmation à une date future.
- Les performances de la page d'accueil (rendu sans JavaScript, poids inférieur à 1 Mo, LCP) restent régies par la constitution (principe III) et les exigences non fonctionnelles communes ; la photo de l'accroche y est la contrainte principale.
