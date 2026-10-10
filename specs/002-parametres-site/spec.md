# Feature Specification: Paramètres du site

**Feature Branch**: `002-parametres-site`

**Created**: 2026-10-09

**Status**: Draft

**Input**: User description: "docs/specs-input/002-parametres-site/spec-input.md (SPEC 002 — priorité P1, dépend de la SPEC 001)"

## Clarifications

### Session 2026-10-09

- Q: Que se passe-t-il quand l'adresse « Recevoir les messages du formulaire sur » est vide ou que l'envoi d'e-mail échoue ? → A: Le message est toujours conservé dans le backoffice ; l'e-mail n'est qu'une copie, envoyée seulement si une adresse valide est renseignée.
- Q: Le logo est-il téléversé depuis la page des paramètres ou choisi dans une médiathèque ? → A: Téléversé directement depuis la page des paramètres ; un seul logo actif.
- Q: Comment le numéro de don est-il présenté au visiteur ? → A: En texte groupé `XX XX XX XX` avec un bouton « Copier le numéro » ; ni lien d'appel ni lien vers l'application de paiement.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Renseigner les numéros de don (Priority: P1)

Un administrateur saisit les numéros Bankily et Masrvi et le nom du bénéficiaire pour que le bloc « Faire un don » du site public devienne utilisable.

**Why this priority**: sans numéros, le bloc « Faire un don » n'affiche que des repères provisoires et ne collecte rien ; c'est la valeur immédiate de cette spec.

**Independent Test**: saisir un numéro Bankily, enregistrer, voir ce numéro sur le site public.

**Acceptance Scenarios**:

1. **Given** le champ « Numéro Bankily » vide, **When** j'ouvre le site public, **Then** il affiche `[NUMÉRO BANKILY]`.
2. **Given** le formulaire des paramètres ouvert, **When** je saisis `22 XX XX XX` (numéro valide) et enregistre, **Then** le site public affiche ce numéro dans la minute.
3. **Given** le formulaire des paramètres ouvert, **When** je saisis un numéro qui n'a pas 8 chiffres et enregistre, **Then** l'enregistrement est refusé avec le message « Le numéro doit contenir 8 chiffres » et rien n'est modifié.
4. **Given** le champ « Numéro Masrvi » vide, **When** j'ouvre le site public, **Then** il affiche `[NUMÉRO MASRVI]`.
5. **Given** un numéro de don renseigné, **When** un visiteur ouvre le bloc « Faire un don » et active « Copier le numéro », **Then** les 8 chiffres sont copiés sans espaces et une confirmation s'affiche.

---

### User Story 2 - Mettre à jour les coordonnées et les réseaux (Priority: P1)

Un administrateur tient à jour les coordonnées de l'association (téléphones, e-mail public, siège), son identité (noms, récépissé, date de création, logo) et ses liens de réseaux sociaux.

**Why this priority**: ces informations apparaissent partout sur le site (pied de page, contact, lien WhatsApp) et changent quand le bureau change.

**Independent Test**: modifier le téléphone principal et vérifier que le lien « Écrire sur WhatsApp » du site utilise le nouveau numéro.

**Acceptance Scenarios**:

1. **Given** un téléphone principal enregistré, **When** je le modifie et enregistre, **Then** le lien « Écrire sur WhatsApp » du site utilise le nouveau numéro.
2. **Given** le champ « Chaîne YouTube » vide, **When** j'ouvre le site public, **Then** l'icône YouTube n'apparaît pas.
3. **Given** un champ obligatoire vide autre que les numéros de don (ex. e-mail public), **When** j'ouvre le site public, **Then** l'emplacement correspondant affiche le repère provisoire de ce champ.
4. **Given** un lien Facebook saisi sans `https://`, **When** j'enregistre, **Then** le lien est complété et enregistré.

---

### User Story 3 - Choisir qui reçoit les messages du formulaire (Priority: P1)

Un administrateur choisit l'adresse e-mail qui reçoit une copie des messages envoyés depuis le formulaire de contact du site.

**Why this priority**: le bureau change de responsable ; les messages ne doivent pas se perdre dans une boîte qui n'est plus consultée.

**Independent Test**: changer l'adresse destinataire, envoyer un message depuis le site, vérifier qu'il arrive à la nouvelle adresse.

**Acceptance Scenarios**:

1. **Given** l'adresse « Recevoir les messages du formulaire sur » modifiée et enregistrée, **When** un visiteur envoie un message, **Then** la copie du message est envoyée à la nouvelle adresse.
2. **Given** une adresse e-mail invalide saisie dans ce champ, **When** j'enregistre, **Then** l'enregistrement est refusé avec un message indiquant l'adresse en cause.

---

### User Story 4 - Savoir ce qu'il reste à compléter (Priority: P2)

Un administrateur voit combien de champs obligatoires restent à renseigner, pour savoir si le site est prêt à être mis en ligne.

**Why this priority**: aide au pilotage, mais ne bloque ni la saisie ni l'affichage public.

**Independent Test**: vider un champ obligatoire, vérifier que le badge « N champs à compléter » augmente en en-tête de page et sur le tableau de bord.

**Acceptance Scenarios**:

1. **Given** 3 champs obligatoires vides, **When** j'ouvre la page des paramètres ou le tableau de bord, **Then** le badge indique « 3 champs à compléter ».
2. **Given** un champ obligatoire contenant encore un repère `[…]` à la place d'une vraie valeur, **When** le badge est calculé, **Then** ce champ est compté comme à compléter.
3. **Given** tous les champs obligatoires renseignés, **When** j'ouvre la page des paramètres, **Then** aucun badge d'alerte n'est affiché.

---

### User Story 5 - Retrouver qui a changé quoi (Priority: P3)

Le bureau peut établir, après coup, qui a modifié un paramètre, quand, et quelle était l'ancienne valeur.

**Why this priority**: traçabilité exigée par la constitution (principe VI) ; utile en cas d'erreur ou de litige, mais sans effet sur l'usage quotidien.

**Independent Test**: modifier un téléphone, puis consulter le journal d'activité et y retrouver l'entrée.

**Acceptance Scenarios**:

1. **Given** un enregistrement qui modifie le second téléphone, **When** il est validé, **Then** le journal contient le nom du champ, l'ancienne valeur, la nouvelle valeur, l'auteur et l'horodatage.
2. **Given** un enregistrement qui modifie un champ sensible, **When** il est validé, **Then** le journal indique que le champ a changé sans consigner ses valeurs.
3. **Given** un enregistrement sans aucune modification, **When** il est validé, **Then** aucune entrée n'est ajoutée au journal.

---

### Edge Cases

- **Format des numéros** : un numéro saisi avec espaces, tirets ou indicatif `+222` est normalisé (seuls les 8 chiffres sont conservés) et s'affiche groupé `XX XX XX XX`.
- **Adresses de réseaux sociaux** : une URL sans `https://` est complétée. Un domaine incohérent avec le champ (ex. lien Facebook dans le champ LinkedIn) déclenche un avertissement mais n'empêche pas l'enregistrement.
- **Badge de complétion** : il compte les champs obligatoires vides ou contenant encore un repère `[…]` ; les champs facultatifs n'y figurent jamais.
- **Champ facultatif vidé** : l'élément correspondant (ex. icône YouTube) disparaît du site au lieu d'afficher un repère.
- **Adresse destinataire vide ou envoi en échec** : le message n'est jamais perdu ; il reste consultable dans le backoffice, sans copie par e-mail.
- **Éditeur** : un Éditeur n'a ni accès à la page, ni accès aux valeurs, ni possibilité de les modifier (réponse « Accès réservé aux administrateurs »).
- **Enregistrements simultanés** : si deux administrateurs enregistrent en même temps, le dernier enregistrement l'emporte et les deux apparaissent au journal.
- **Logo** : un fichier qui n'est pas une image (formats acceptés : PNG et JPEG) ou qui est trop lourd est refusé avec un message clair ; le logo précédent est conservé.
- **Valeur contenant uniquement des espaces** : traitée comme vide.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Seul un administrateur DOIT pouvoir consulter et modifier les paramètres ; un Éditeur ou un visiteur non connecté DOIT être refusé.
- **FR-002**: Le système DOIT gérer les groupes de paramètres suivants :
  - *Dons par mobile* : numéro Bankily, numéro Masrvi, nom du bénéficiaire ;
  - *Contact* : téléphone principal (utilisé pour WhatsApp), second téléphone, e-mail public, siège en français et en arabe ;
  - *Association* : nom en français et en arabe, numéro de récépissé, date de création, logo ;
  - *Réseaux et notifications* : Facebook, LinkedIn, YouTube (facultatif), e-mail destinataire des messages du formulaire.
- **FR-003**: Un paramètre vide DOIT produire sur le site le repère provisoire qui lui correspond (ex. `[NUMÉRO MASRVI]`), ou masquer l'élément correspondant s'il est facultatif (réseaux).
- **FR-004**: Les modifications DOIVENT être visibles sur le site public sans étape de publication, au plus 60 secondes après l'enregistrement.
- **FR-005**: Le système DOIT afficher le nombre de champs obligatoires à compléter, en en-tête de la page des paramètres et sur le tableau de bord.
- **FR-006**: Chaque enregistrement DOIT être inscrit au journal d'activité : champ modifié, ancienne valeur, nouvelle valeur, auteur, horodatage. Pour les champs sensibles, seul le fait qu'ils ont changé est consigné.
- **FR-007**: Les numéros de téléphone et de don DOIVENT être validés (8 chiffres, après normalisation) ; en cas d'échec, l'enregistrement est refusé avec le message « Le numéro doit contenir 8 chiffres ».
- **FR-008**: Les adresses e-mail DOIVENT être validées ; les adresses web de réseaux DOIVENT être complétées par `https://` si le schéma manque.
- **FR-009**: L'enregistrement DOIT être atomique : si un seul champ est invalide, aucun champ de la demande n'est modifié et chaque erreur est affichée à côté du champ concerné.
- **FR-010**: Le lien « Écrire sur WhatsApp » du site DOIT être construit à partir du téléphone principal ; s'il est vide, le lien DOIT être masqué.
- **FR-011**: Les messages envoyés par le formulaire de contact DOIVENT toujours être conservés dans le backoffice. Une copie par e-mail DOIT être envoyée à l'adresse « Recevoir les messages du formulaire sur » en vigueur au moment de l'envoi, seulement si cette adresse est renseignée et valide ; sans adresse, ou si l'envoi échoue, le message reste consultable dans le backoffice.
- **FR-012**: Les contenus à double langue (nom de l'association, siège) DOIVENT être saisis en paires français / arabe ; sur le site, chaque langue affiche sa propre valeur, avec le repère provisoire si elle est vide.
- **FR-013**: Le site public NE DOIT exposer que les paramètres destinés à l'affichage public ; l'adresse destinataire des messages du formulaire ne DOIT jamais apparaître dans les pages publiques.
- **FR-014**: Sur le site public, chaque numéro de don DOIT s'afficher en texte groupé `XX XX XX XX` accompagné d'un bouton « Copier le numéro » (zone tactile d'au moins 44 × 44 px, libellé disponible en FR et AR) ; le numéro NE DOIT PAS être un lien d'appel ni un lien vers une application de paiement. Un numéro vide n'affiche ni bouton ni numéro, seulement son repère provisoire.

### Key Entities *(include if feature involves data)*

- **Paramètre** : élément de configuration identifié par une clé, avec sa valeur, son groupe (dons, contact, association, réseaux et notifications), le caractère obligatoire ou facultatif, le repère provisoire affiché quand il est vide, l'auteur et la date de dernière modification. Les paramètres bilingues existent en deux valeurs (FR / AR).
- **Entrée du journal** : trace d'un changement de paramètre (champ, ancienne et nouvelle valeur ou mention « modifié » pour un champ sensible, auteur, horodatage) ; rattachée au journal d'activité défini par la SPEC 001.
- **Logo de l'association** : image téléversée par un administrateur, affichée sur le site ; un seul logo est actif à la fois. Il est téléversé directement depuis la page des paramètres, sans médiathèque intermédiaire.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un administrateur renseigne les deux numéros de don en moins de 2 minutes, depuis un téléphone comme depuis un ordinateur (v1.2, spec 017).
- **SC-002**: Une fois tous les paramètres obligatoires renseignés, le site public ne contient plus aucun repère `[…]` lié aux paramètres (contrôle automatisé sur le HTML rendu des pages publiques).
- **SC-003**: Toute modification enregistrée est visible sur le site public en moins de 60 secondes dans 100 % des cas.
- **SC-004**: 100 % des enregistrements qui modifient au moins un paramètre produisent une entrée au journal, et 0 % de ceux qui ne modifient rien.
- **SC-005**: Un Éditeur ne peut ni lire ni modifier les paramètres, ni par l'interface ni par l'API.
- **SC-006**: Une saisie invalide (numéro, e-mail) n'est jamais enregistrée et l'administrateur voit l'erreur sans perdre le reste de sa saisie.

## Assumptions

- La SPEC 001 est livrée : l'authentification, le rôle Administrateur, le tableau de bord et le journal d'activité existent. Cette spec s'appuie sur eux sans les redéfinir.
- Comme en SPEC 001, l'interface d'administration est en français seulement ; l'arabe y est hors périmètre. Seules les *valeurs* bilingues (nom, siège) sont saisies en FR et en AR.
- Le nom du bénéficiaire des dons est un paramètre texte libre, saisi par l'administrateur ; le système n'en suppose aucune valeur et affiche un repère provisoire tant qu'il est vide. La question de son orthographe exacte dans Bankily et Masrvi relève de la saisie, pas de la spec.
- Les moyens de don sont limités à Bankily et Masrvi. Un numéro Sedad ou un RIB bancaire n'est pas prévu ; s'il devient nécessaire, il fera l'objet d'une spec ou d'une évolution ultérieure.
- Les numéros mauritaniens comptent 8 chiffres et commencent par 2, 3 ou 4 ; l'indicatif `+222` est accepté en saisie mais n'est pas conservé. Un numéro à 8 chiffres qui ne commence pas par 2, 3 ou 4 est refusé avec le message « Le numéro doit commencer par 2, 3 ou 4 ».
- Les champs obligatoires sont : numéros Bankily et Masrvi, nom du bénéficiaire, téléphone principal, e-mail public, siège (FR et AR), nom de l'association (FR et AR), récépissé, date de création, logo, Facebook, LinkedIn et e-mail destinataire des messages. Seuls le second téléphone et YouTube sont facultatifs.
- Les champs « sensibles » du journal sont ceux dont la valeur ne doit pas être conservée dans l'historique : les deux adresses e-mail (publique et destinataire des messages) et le logo. Pour eux, le journal indique seulement que le champ a changé.
- Le journal d'activité est consultable selon les règles de la SPEC 001 ; aucun nouvel écran de consultation n'est créé ici.
- Cette spec fournit les données, l'écran d'administration et les briques d'affichage (numéro de don avec bouton « Copier le numéro », formats, lien WhatsApp). Leur intégration dans les pages du site relève des SPEC 004 et 008, l'envoi de la copie des messages de la SPEC 009 et l'affichage du badge sur le tableau de bord de la SPEC 011.
- Les scénarios US1-1, US1-2, US2-1, US2-2 et US3-1 décrivent un comportement de bout en bout (affichage sur le site, envoi d'un e-mail). La SPEC 002 les vérifie au niveau de l'API, du composant d'affichage et des fonctions de format ; les SPEC 004 et 008 (pages du site) et 009 (messages) les complètent de bout en bout.
- Aucune étape de brouillon ou de publication n'existe pour les paramètres : l'enregistrement vaut mise en ligne.
- Les repères provisoires affichés pour chaque paramètre vide sont ceux de la maquette et de la constitution (principe V : « rien d'inventé »).
- Le logo des paramètres reste téléversé par sa propre route (PNG ou JPEG, 2 Mo, réencodé). Le brancher sur le sélecteur de médias de la SPEC 003 (emplacement `LOGO_CLUB`, SVG compris, réservé aux administrateurs) et migrer l'actuel `logo/<uuid>.png` fera l'objet d'une reprise ultérieure (SPEC 003, plan.md « Périmètre »).
