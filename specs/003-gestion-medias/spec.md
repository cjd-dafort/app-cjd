# Feature Specification: Gestion des médias (photos et logos)

**Feature Branch**: `003-gestion-medias`

**Created**: 2026-10-09

**Status**: Draft

**Input**: User description: "docs/specs-input/003-gestion-medias/spec-input.md (SPEC 003 — priorité P1, dépend de la SPEC 001)"

## Clarifications

### Session 2026-10-09

- Q: Que devient un média remplacé sur un contenu quand aucun autre contenu ne l'utilise ? → A: Il est supprimé automatiquement, avec ses versions, 30 jours après qu'il n'est plus utilisé par aucun contenu.
- Q: La photo d'origine est-elle conservée après l'envoi ? → A: Oui, en privé (jamais servie au public), débarrassée de ses métadonnées dont la position GPS et redressée ; elle sert à refaire un recadrage ou à régénérer les versions.
- Q: Que fait le système face à une photo trop petite pour bien s'afficher à son emplacement ? → A: Rien de particulier : aucun contrôle de taille minimale et aucun avertissement ; toute photo valide est acceptée, sans jamais être agrandie artificiellement.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ajouter une photo depuis le téléphone (Priority: P1)

Un membre du bureau, depuis son téléphone, choisit une photo pour illustrer un contenu (action, accroche, portrait, partenaire). La photo est envoyée, apparaît en aperçu, puis s'affiche sur le site public recadrée et légère, même sur une connexion mobile lente.

**Why this priority**: sans photos, le site public n'a pas d'illustrations ; et la plupart des membres du bureau travaillent depuis un téléphone. Toutes les specs de contenu (actions, bureau, partenaires, paramètres) en dépendent.

**Independent Test**: depuis l'écran d'une action, choisir une photo de 6 Mo prise au téléphone ; elle s'affiche recadrée et légère sur le site.

**Acceptance Scenarios**:

1. **Given** un écran de contenu avec un emplacement photo, **When** je choisis une photo JPEG, PNG, WebP ou HEIC de moins de 15 Mo, **Then** elle est envoyée avec une barre de progression, puis affichée en aperçu ; une photo HEIC est d'abord convertie en JPEG par le navigateur (iPhone, iPad, Safari).
   Sur un navigateur de bureau qui ne sait pas lire le HEIC, un message explique comment envoyer la photo (depuis le téléphone, ou convertie en JPEG).
2. **Given** un écran de contenu avec un emplacement photo, **When** je choisis un fichier de plus de 15 Mo ou qui n'est pas une image, **Then** il est refusé avec un message clair indiquant la raison.
3. **Given** un envoi en cours, **When** la connexion coupe, **Then** un bouton « Réessayer » apparaît et le contenu en cours de modification n'est pas perdu.
4. **Given** une photo prise en portrait avec une orientation enregistrée par l'appareil, **When** elle est enregistrée, **Then** elle s'affiche dans le bon sens, redressée automatiquement.
5. **Given** une photo contenant des métadonnées (dont la position GPS), **When** elle est enregistrée, **Then** ces métadonnées sont supprimées et ne se retrouvent dans aucune version publiée.

---

### User Story 2 - Décrire l'image (Priority: P1)

Un membre du bureau renseigne, pour chaque photo de contenu, une description en français et en arabe (texte alternatif) pour que les visiteurs qui ne voient pas l'image la comprennent.

**Why this priority**: obligation d'accessibilité et de bilinguisme à égalité du projet ; la description française conditionne la publication.

**Independent Test**: tenter de publier un contenu dont la photo n'a pas de description française, constater le refus, puis renseigner la description et publier.

**Acceptance Scenarios**:

1. **Given** une photo de contenu sans description française, **When** je tente de publier le contenu, **Then** la publication est refusée avec un message indiquant la description manquante.
2. **Given** une photo avec une description française et sans description arabe, **When** je publie le contenu, **Then** la publication est acceptée et la version arabe du site signale visiblement l'absence de description plutôt que d'en inventer une.
3. **Given** une photo décrite en FR et en AR, **When** un visiteur ouvre le site dans l'une ou l'autre langue, **Then** l'image porte la description de la langue affichée.

---

### User Story 3 - Recadrer (Priority: P2)

Un membre du bureau choisit la zone visible d'une photo, au format imposé par son emplacement, sans abîmer la photo d'origine.

**Why this priority**: améliore le rendu (visages, sujet principal) mais un recadrage automatique centré suffit pour publier ; ce n'est pas bloquant.

**Independent Test**: recadrer une photo sur un visage, enregistrer, vérifier le rendu public, puis rouvrir le recadrage et constater que la photo d'origine est intacte.

**Acceptance Scenarios**:

1. **Given** une photo à l'emplacement « accroche » ou « action », **When** je clique « Recadrer », **Then** je choisis la zone visible dans un cadre au format 3:2.
2. **Given** une photo à l'emplacement « portrait » ou « logo », **When** je clique « Recadrer », **Then** je choisis la zone visible dans un cadre au format 1:1.
3. **Given** un recadrage enregistré, **When** je rouvre le recadrage, **Then** la zone choisie précédemment est restituée et je peux la modifier ; la photo d'origine n'a jamais été altérée.
4. **Given** une photo jamais recadrée, **When** elle est affichée sur le site, **Then** elle est recadrée par défaut au centre, au format de l'emplacement.

---

### User Story 4 - Ajouter un logo en image vectorielle (Priority: P2)

Un membre du bureau téléverse le logo du club ou celui d'un partenaire au format SVG, pour qu'il reste net à toutes les tailles.

**Why this priority**: les logos de partenaires arrivent souvent en SVG ; les accepter évite des conversions manuelles, mais JPEG/PNG/WebP restent possibles.

**Independent Test**: téléverser un SVG contenant un script pour un partenaire ; il est accepté, nettoyé, et aucun script ne subsiste dans le fichier servi.

**Acceptance Scenarios**:

1. **Given** l'emplacement « logo du club » ou « logo de partenaire », **When** je téléverse un fichier SVG de moins de 15 Mo, **Then** il est accepté.
2. **Given** un SVG contenant du code actif (script, gestionnaire d'événement, lien externe), **When** il est enregistré, **Then** ce code est retiré et le fichier servi n'en contient aucun.
3. **Given** un emplacement de photo de contenu (action, accroche, portrait), **When** je tente d'y téléverser un SVG, **Then** il est refusé avec un message clair.

---

### User Story 5 - Retirer un média inutile (Priority: P3)

Un membre du bureau supprime un média qui n'est plus utile, sans jamais casser un contenu publié.

**Why this priority**: simple hygiène ; aucun risque tant que la suppression d'un média utilisé reste interdite.

**Independent Test**: supprimer un média libre (succès) puis tenter de supprimer un média utilisé par une action (refus explicatif).

**Acceptance Scenarios**:

1. **Given** un média utilisé par au moins un contenu, **When** je tente de le supprimer, **Then** la suppression est refusée avec un message indiquant les contenus qui l'utilisent.
2. **Given** un média utilisé par aucun contenu, **When** je le supprime, **Then** il disparaît, ainsi que toutes ses versions, et son adresse publique ne répond plus.

---

### Edge Cases

- Photo prise en portrait avec orientation enregistrée par l'appareil : redressée automatiquement.
- Métadonnées (dont position GPS) : supprimées à l'enregistrement.
- Média encore utilisé par un contenu : non supprimable.
- Logo SVG : accepté uniquement pour les partenaires et le logo du club, nettoyé de tout code actif.
- Fichier dont l'extension annonce une image mais dont le contenu n'en est pas une : refusé comme « n'est pas une image ».
- Photo plus petite que la plus grande taille servie : jamais agrandie artificiellement.
- Photo plus petite que l'emplacement visé : acceptée telle quelle, sans contrôle de taille minimale ni avertissement.
- Coupure de connexion pendant l'envoi : envoi relançable sans perdre le formulaire en cours.
- Deux envois du même fichier : deux médias distincts, sans écrasement.
- Remplacement d'une photo sur un contenu : l'ancien média reste disponible tant qu'il est utilisé ailleurs ; sinon il est supprimé automatiquement après 30 jours (FR-016).
- Média de nouveau utilisé avant l'échéance des 30 jours : le compte à rebours est annulé et le média est conservé.
- Lien public d'un média supprimé ou inexistant : le site n'affiche pas d'image cassée mais l'emplacement de repli prévu.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT accepter les photos aux formats JPEG, PNG, WebP et HEIC, et les logos au format SVG, avec un poids maximal de 15 Mo par fichier, et DOIT refuser tout autre fichier avec un message clair. Une photo HEIC est acceptée par conversion en JPEG dans le navigateur avant l'envoi ; là où le navigateur ne sait pas la lire, un message guide l'utilisateur (le serveur, lui, ne reçoit jamais de HEIC et le refuse avec ce même message).
- **FR-002**: Le système DOIT vérifier que le contenu du fichier correspond réellement à un format accepté, sans se fier au nom ni au type annoncé.
- **FR-003**: Le système DOIT produire, pour chaque photo, des versions de 480, 960 et 1600 px de large, chacune en WebP et en JPEG, et servir au visiteur la plus adaptée à son écran.
- **FR-004**: Le système DOIT supprimer toutes les métadonnées des photos (dont la position GPS) et corriger leur orientation avant toute publication ; la même règle s'applique à la photo d'origine conservée (FR-017).
- **FR-005**: Le système DOIT conserver le recadrage choisi (zone visible) séparément de la photo d'origine, qui n'est jamais altérée par un recadrage ; le système DOIT permettre de refaire un recadrage ou de régénérer les versions à partir d'elle.
- **FR-006**: Le système DOIT imposer le format de recadrage selon l'emplacement : 3:2 pour l'accroche, les actions et la couverture d'une actualité (ce dernier ratio est une hypothèse, à confirmer par la SPEC 010), 1:1 pour les portraits et les logos. *Note (SPEC 003.1, 2026-12-17) : l'accroche de la page d'accueil passe en 16:9 ; la photo d'une action a en plus un cadrage « mise en avant » 16:9 (voir `specs/003.1-recadrage/spec.md`).*
- **FR-007**: Les médias DOIVENT être servis avec une mise en cache d'un an par le navigateur ; tout changement de contenu d'un média DOIT donner une nouvelle adresse pour que les visiteurs voient la mise à jour.
- **FR-008**: Le système DOIT accepter le SVG uniquement pour le logo du club et les logos de partenaires, et DOIT le nettoyer de tout code actif avant de le servir.
- **FR-009**: Le système DOIT permettre de saisir, pour chaque photo de contenu, une description en français et en arabe, et DOIT empêcher la publication d'un contenu dont une photo n'a pas de description française.
- **FR-010**: Le système DOIT afficher la progression d'un envoi, un aperçu à son terme, et proposer « Réessayer » en cas d'échec sans faire perdre le contenu en cours de modification.
- **FR-011**: Le système DOIT interdire la suppression d'un média utilisé par un contenu et DOIT indiquer quels contenus l'utilisent.
- **FR-012**: Le système DOIT réserver l'ajout, la modification (recadrage, descriptions) et la suppression de médias aux utilisateurs authentifiés du backoffice selon leur rôle (SPEC 001) ; l'emplacement « logo du club », qui relève de l'écran des paramètres, est réservé aux administrateurs.
- **FR-013**: Le système DOIT enregistrer pour chaque média : nom d'origine, type, dimensions, poids, recadrage, versions produites, auteur de l'envoi et date.
- **FR-014**: Le sélecteur de média DOIT être un composant unique réutilisable par tous les écrans de contenu, utilisable au toucher sur téléphone et, sur ordinateur, au clavier, à la souris et par glisser-déposer (v1.2, spec 017).
- **FR-015**: Les médias DOIVENT être inclus dans la sauvegarde quotidienne de la plateforme.
- **FR-016**: Le système DOIT supprimer automatiquement, avec toutes ses versions, tout média qui n'est plus utilisé par aucun contenu depuis 30 jours, et DOIT annuler ce délai si le média est de nouveau utilisé avant son échéance.
- **FR-017**: Le système DOIT conserver la photo d'origine en privé : elle n'est jamais servie au public, et elle est débarrassée de ses métadonnées (dont la position GPS) et redressée dès l'enregistrement.

### Key Entities

- **Média** : un fichier image téléversé (photo ou logo). Attributs : identifiant, nom d'origine, type de fichier, largeur, hauteur, poids, recadrage (position et taille de la zone visible), versions produites, auteur de l'envoi, date d'envoi, descriptions FR et AR.
- **Version d'un média** : déclinaison d'un média à une largeur et un format donnés, servie aux visiteurs.
- **Emplacement** : endroit d'un contenu qui reçoit un média (accroche, action, couverture d'actualité, portrait, logo du club, logo de partenaire) ; il impose le format de recadrage et les types de fichiers acceptés.
- **Contenu utilisateur** : action, membre du bureau, partenaire, paramètres du site… qui référence un média et en empêche la suppression.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Une photo de téléphone de 5 Mo est servie sur mobile en moins de 150 Ko.
- **SC-002**: Aucune image publiée ne contient de coordonnées GPS (vérifié par un test automatisé sur tous les formats que reçoit le serveur : JPEG, PNG et WebP ; le HEIC est converti en JPEG avant l'envoi, FR-001).
- **SC-003**: Un membre du bureau ajoute et décrit une photo en moins de 2 minutes, sans aide, depuis un téléphone comme depuis un ordinateur (v1.2, spec 017).
- **SC-004**: 100 % des photos portrait prises au téléphone s'affichent dans le bon sens.
- **SC-005**: Aucun SVG servi par le site ne contient de code actif (vérifié par un test automatisé avec des fichiers piégés).
- **SC-006**: Aucun média utilisé par un contenu publié ne peut être supprimé : 0 image cassée sur le site public après toute suppression.
- **SC-007**: Un visiteur qui revient sur le site ne re-télécharge aucune image déjà vue.

## Assumptions

- Cette spec livre les **règles** des médias (description française obligatoire, interdiction de supprimer un média utilisé, nettoyage des médias inutilisés) et le sélecteur ; elle ne crée aucun contenu. Les scénarios qui parlent de « publier un contenu » (US2-1) ou d'un média « utilisé par un contenu » (US5-1, FR-011) sont donc vérifiés ici avec un contenu factice de test, puis appliqués pour de bon par chaque spec de contenu (004, 006, 007, 010), qui doit appeler la règle dans son « Publier » et déclarer ses usages de médias. Ces points font partie de la définition de terminé de ces specs.
- Le rôle exact autorisé à téléverser et supprimer est défini par la SPEC 001 (authentification et rôles) ; cette spec n'introduit pas de nouveau rôle.
- Il n'existe pas de médiathèque générale en v1 : les médias sont ajoutés depuis l'emplacement d'un contenu, et la suppression d'un média non utilisé se fait depuis ce contexte. Une page de gestion globale est hors périmètre ; le nettoyage des médias inutilisés est automatique (FR-016).
- Les photos HEIC (iPhone) sont converties en JPEG par le navigateur avant l'envoi (FR-001) ; la raison technique est dans `research.md` R-02.
- Les originaux sont conservés : l'espace disque et la sauvegarde en tiennent compte (plafond de 15 Mo par fichier).
- Les vidéos, documents PDF et galeries massives sont hors périmètre.
- La description arabe n'est pas bloquante pour la publication (seule la française l'est), conformément à la spec d'origine ; l'absence est signalée au bureau et visible comme repère, jamais comblée par une invention.
- Le poids de 15 Mo s'applique au fichier envoyé ; les versions servies sont bien plus légères.
- Les SPEC 002 (logo du club), 004 et suivantes consommeront le sélecteur de média livré ici ; le raccordement du logo des paramètres à ce sélecteur est suivi dans la SPEC 002 ou une reprise ultérieure.
- Les choix techniques (stockage, bibliothèque de traitement d'image, chemins, interfaces) relèvent de `plan.md` et de la spécification technique.
