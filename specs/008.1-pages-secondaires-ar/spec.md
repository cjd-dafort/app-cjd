# Feature Specification: Pages secondaires du site en arabe (enfant de la SPEC 008)

**Feature Branch**: `008.1-pages-secondaires-ar`

**Created**: 2026-12-24

**Status**: Implemented (2026-12-24) ; relecture des textes arabes à faire avant la mise en ligne

**Input**: User description: "docs/specs-input/008.1-pages-secondaires-ar/spec-input.md (SPEC 008.1 — Pages secondaires du site en arabe, enfant de la 008, priorité P1, dépend des SPEC 008, 010, 015 et 021)"

**Spec parente** : SPEC 008 — Site public (`specs/008-site-public/`). Les SPEC 010 (actualités), 015 (transparence) et
021 (vérification d'une carte) ont déjà livré leurs pages en français et en arabe, avant l'existence des planches
arabes. La présente spec **aligne** ces pages arabes sur leurs planches, garantit le passage d'une langue à l'autre sur
la même page et organise la relecture des textes arabes. Elle ne retire aucune exigence des specs citées.

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble ; aucun
défilement horizontal de 360 à 1920 px. Planches lues dans l'artifact le 2026-12-24.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Section Actualités (AR), dans la page d'accueil | `Site-Actualites-AR` | `Site-Actualites-Desktop-AR` |
| Page d'une actualité (AR) | `Site-Article-AR` | `Site-Article-Desktop-AR` |
| Transparence (AR), section de l'accueil et page seule | `Site-Transparence-AR` | `Site-Transparence-Desktop-AR` |
| Vérification d'une carte (AR) | `Site-Verification-AR` | `Site-Verification-Desktop-AR` |

### Écarts constatés entre les pages livrées et les planches

Relevés le 2026-12-24 par lecture du code et des planches, sans comparaison à l'écran ; la revue `verification-maquette`
complétera.

| Page | Planche arabe | Page arabe livrée | Traitement |
|---|---|---|---|
| Transparence | La devise suit le nombre dans le sens de lecture arabe | Nombre et devise sont affichés dans l'ordre du français | FR-006 |
| Actualité | Boutons de partage « واتساب » et « فيسبوك » | « WhatsApp » et « Facebook » en caractères latins | FR-005 |
| Actualités | « اقرأ الخبر » | « قراءة الخبر » | FR-005 |
| Transparence | « المصاريف », « موّلونا هذه السنة », « تبرّع الآن » | « النفقات », « مولونا هذا العام », « تبرّع » | FR-005 |
| Vérification (desktop) | « الرمز المُتحقَّق منه: » | « الرمز » | FR-005 |
| Vérification | Heure : « على الساعة 10:24 » | « في 10:24 ص » | FR-005 |
| Transparence, Vérification | « 2026-2027 » dans une phrase | « 2027-2026 » (mesuré dans Chromium) | FR-007 |
| Transparence | « 54 % » | « % 54 » (mesuré dans Chromium) | FR-007 |

La planche s'écarte aussi de règles déjà décidées ; dans ces cas, **la règle l'emporte** :

- donateurs cités par leur nom : seul le nombre de dons est publié (SPEC 015) ;
- date de fin affichée pour une carte expirée : texte général sans date (SPEC 021) ;
- nom du membre écrit en lettres arabes dans la phrase de statut : le nom imprimé sur la carte n'est pas traduit ;
- « Lien copié », resté en français sur la planche arabe : texte arabe.

Écarts de mise en page communs au français, reportés dans une autre spec par décision du 2026-12-24 : `research.md`, R-14.

## Clarifications

### Session 2026-12-24

Réponses prises par défaut (option recommandée, appuyée sur les specs, la planche ou la constitution) ; réexaminables par
le bureau.

- Q: Faut-il créer une page « toutes les actualités », évoquée par l'entrée du plan ? → A: Non. Les planches montrent
  une **section** ; le site n'a pas de page de liste (SPEC 010.1).
- Q: Où mène le sélecteur quand la page n'existe pas dans l'autre langue ? → A: À l'accueil de l'autre langue, comme
  aujourd'hui (SPEC 010 et 015), jamais à une page introuvable. C'est la seule exception à la règle « même page ».
- Q: Qui relit les textes arabes ? → A: `[À DÉSIGNER]` par le bureau (point ouvert n° 28). La relecture conditionne la
  mise en ligne, pas le développement ni la fusion.
- Q: Sur quoi porte la relecture : les planches ou le site ? → A: Sur les textes d'interface arabes réellement affichés
  par les quatre pages, réunis dans une liste français / arabe. Les contenus saisis par le bureau (actualités, textes
  du bilan) restent de sa responsabilité.
- Q: Une correction du relecteur différente de la planche est-elle admise ? → A: Oui, le texte relu l'emporte ; l'écart
  est noté et la planche n'est modifiée que sur demande.
- Q: Où la condition « textes arabes relus » est-elle vérifiée avant la mise en ligne ? → A: Dans la procédure de mise en
  production du projet, comme point à cocher qui renvoie à la liste de relecture ; pas de blocage automatique.
- Q: Quelles formes la phrase arabe du nombre de dons doit-elle prendre ? → A: Celles de l'arabe : 1, 2, 3 à 10, 11 à 99,
  puis 100 et plus selon les deux derniers chiffres ; une seule forme pour tous les pluriels, comme aujourd'hui, est
  fautive. Les formes exactes sont soumises au relecteur.
- Q: Le bilan imprimé ou enregistré en PDF depuis la page arabe est-il concerné ? → A: Oui, c'est la même page : arabe, de
  droite à gauche, mêmes règles de montants.
- Q: Le changement d'affichage des montants touche-t-il le backoffice, qui montre les mêmes graphiques ? → A: Non, ses
  écrans restent en français et inchangés.
- Q: L'en-tête et le pied de page sont-ils concernés par l'alignement des libellés ? → A: Non, ils servent à tout le site :
  relus avec le reste, mais non modifiés ici. FR-005 et SC-003 portent sur le contenu propre aux quatre écrans.
- Q: Quels exercices (« 2025-2026 ») le site doit-il protéger de l'inversion ? → A: Ceux du bilan et de la vérification
  d'une carte. Le texte libre d'une actualité est affiché tel que saisi.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Passer d'une langue à l'autre sans quitter la page (Priority: P1)

Un visiteur ouvre une page secondaire depuis un lien partagé ou un QR code, touche « عربي » et lit la même page en arabe,
de droite à gauche. Il peut revenir au français de la même manière.

**Why this priority**: une grande partie du village lit en arabe, et ces pages s'ouvrent souvent directement, sans passer
par l'accueil.

**Independent Test**: depuis une actualité, la page Transparence et la vérification d'une carte, toutes disponibles dans
les deux langues, toucher « عربي » puis « FR » ; vérifier à chaque fois que la page est la même et que la langue et le
sens d'écriture ont changé.

**Acceptance Scenarios**:

1. **Given** une page secondaire en français qui existe en arabe, **When** je touche « عربي », **Then** j'arrive sur la
   même page en arabe, de droite à gauche, et non sur l'accueil.
2. **Given** une page secondaire en arabe, **When** je touche le lien vers le français, **Then** je reviens à la même page
   en français.
3. **Given** le résultat de vérification d'une carte, **When** je change de langue, **Then** le résultat de la même carte
   s'affiche dans l'autre langue, sans ressaisir le code.
4. **Given** la section « Actualités » ou « Transparence » de l'accueil, **When** je change de langue, **Then** la même
   section s'affiche dans l'autre langue (SPEC 008).
5. **Given** une actualité ou un bilan sans version arabe, **When** je touche « عربي », **Then** j'arrive sur l'accueil en
   arabe, jamais sur une page introuvable.
6. **Given** un navigateur sans JavaScript, **When** je change de langue sur une page secondaire, **Then** j'arrive sur la
   même page dans l'autre langue.

---

### User Story 2 - Lire les actualités et le bilan en arabe (Priority: P1)

Un parent lit en arabe une actualité du club et l'emploi des dons, avec une mise en page conforme aux planches et sans
français au milieu du texte.

**Why this priority**: le bilinguisme à égalité est le premier principe de la constitution, et la transparence n'a de
valeur que si elle est comprise.

**Independent Test**: avec une actualité et un bilan publiés dans les deux langues, ouvrir en arabe la section
« Actualités », l'actualité et la page Transparence, en 390 px et en 1440 px, et les comparer aux planches.

**Acceptance Scenarios**:

1. **Given** des actualités publiées en arabe, **When** j'ouvre l'accueil en arabe, **Then** la section « الأخبار » suit
   sa planche : la première en grand et les suivantes en lignes au téléphone, trois cartes sur ordinateur.
2. **Given** une actualité en arabe, **When** je l'ouvre, **Then** le fil d'Ariane, la date, les boutons de partage, le
   lien « ادعمونا » et les autres actualités sont en arabe et mènent à des pages arabes.
3. **Given** une actualité en arabe, **When** je copie son lien, **Then** le bouton et le message de confirmation sont en
   arabe et le lien copié est celui de la page arabe.
4. **Given** un bilan publié en arabe, **When** j'ouvre la page Transparence, **Then** chaque montant est en chiffres
   occidentaux, ses milliers dans le bon ordre, suivi de « أوقية » dans le sens de lecture arabe.
5. **Given** la page Transparence en arabe, **When** je l'imprime ou l'enregistre en PDF, **Then** le document est en
   arabe, de droite à gauche, avec les mêmes montants qu'à l'écran.
6. **Given** un bilan qui compte 1, 2, 5, 11 ou 100 dons, **When** je lis la page en arabe, **Then** la phrase du nombre
   de dons est accordée à ce nombre.
7. **Given** un contenu sans traduction arabe, **When** je lis une page arabe, **Then** l'élément est masqué ; aucun
   texte français ne le remplace.

---

### User Story 3 - Vérifier une carte en arabe (Priority: P1)

Une personne à qui l'on présente une carte de membre scanne son QR code et comprend le résultat en arabe ; le statut
figure aussi en français pour la personne qui l'accompagne.

**Why this priority**: la vérification se fait sur le moment, au téléphone ; un résultat mal compris lui ôte son utilité.

**Independent Test**: ouvrir en arabe la vérification d'une carte valide, expirée, révoquée, remplacée et d'un code
inconnu ; lire à chaque fois le statut en arabe puis en français.

**Acceptance Scenarios**:

1. **Given** la page de vérification en arabe, **When** le résultat s'affiche, **Then** le statut apparaît d'abord en
   arabe, puis en français, pour chaque statut possible.
2. **Given** une carte valide, **When** je lis la page en arabe, **Then** le nom du membre reste tel qu'imprimé, et le
   numéro et le code se lisent de gauche à droite sans être inversés.
3. **Given** la page de vérification en arabe sur ordinateur, **Then** elle montre aussi « Comment vérifier une carte » en
   arabe, comme la planche.

---

### User Story 4 - Mettre en ligne des textes arabes relus (Priority: P2)

Avant la mise en ligne, la personne désignée par le bureau relit les textes arabes des quatre pages, face au français, et
donne son accord ou ses corrections.

**Why this priority**: des fautes en arabe nuiraient à la crédibilité du club ; la relecture ne bloque toutefois pas le
développement.

**Independent Test**: remettre la liste de relecture à une personne arabophone qui n'a pas accès au code ; elle peut la
relire en entier et y noter ses corrections.

**Acceptance Scenarios**:

1. **Given** les quatre pages terminées, **When** la relecture commence, **Then** le relecteur dispose d'une liste où
   chaque texte d'interface arabe figure à côté du français, avec la page où il apparaît.
2. **Given** des corrections du relecteur, **When** elles sont appliquées, **Then** les pages affichent les textes
   corrigés et la liste indique le nom du relecteur et la date de son accord.
3. **Given** une relecture sans accord consigné, **When** on suit la procédure de mise en production, **Then** le point
   « textes arabes relus » reste à cocher et renvoie à la liste de relecture.

---

### Edge Cases

- **Contenu sans traduction arabe** : élément masqué (point ouvert n° 6) ; une adresse arabe ouverte directement répond
  « page introuvable » en arabe (SPEC 010.1).
- **Aucune actualité en arabe** : la section « الأخبار » est absente de l'accueil arabe (SPEC 010).
- **Noms propres** : noms de membres, de bailleurs et sigles non traduits ; un nom en lettres latines dans une phrase
  arabe ne dérange ni l'ordre des mots ni la ponctuation.
- **Dates** : mois en arabe, chiffres occidentaux (« 24 أغسطس 2026 »).
- **Pourcentages et exercices** (« 83 % », « 2025-2026 ») : non inversés dans une phrase arabe.
- **Aucun don** : la phrase du nombre de dons est absente (SPEC 015).
- **Titre arabe long** : il passe à la ligne, sans débordement de 360 à 1920 px.
- **Aperçu non publié du bilan** : changer de langue conserve l'aperçu.
- **Vérification limitée ou indisponible** : message en arabe puis en français, comme pour les autres statuts.
- **Repère provisoire** : une donnée manquante s'affiche en arabe (« [بانتظار التأكيد] »), jamais inventée.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** : Chaque page publique DOIT exister en français et en arabe, avec un sélecteur de langue qui garde la page
  courante (même actualité, même bilan, même carte vérifiée), avec ou sans JavaScript.
- **FR-002** : Si la page n'existe pas dans l'autre langue, le sélecteur DOIT mener à l'accueil de cette langue, jamais à
  une page introuvable.
- **FR-003** : Chaque page secondaire DOIT déclarer sa langue et son sens d'écriture. L'actualité et la page Transparence
  DOIVENT indiquer aux moteurs de recherche leur version dans l'autre langue, dans les deux sens, seulement si elle
  existe ; la page de vérification reste exclue des moteurs (SPEC 021).
- **FR-004** : En arabe, les quatre écrans DOIVENT suivre leurs planches mobile et desktop, en miroir de droite à gauche,
  y compris le fil d'Ariane et les icônes directionnelles.
- **FR-005** : Tous les textes d'interface des quatre écrans, hors en-tête et pied de page communs, DOIVENT être en arabe
  et reprendre les libellés des planches, sauf correction du relecteur ou règle contraire listée dans « Écarts constatés » ; les noms des services de partage
  s'écrivent « واتساب » et « فيسبوك ».
- **FR-006** : En arabe, un montant DOIT s'afficher en chiffres occidentaux, avec séparateur de milliers, suivi de
  « أوقية » dans le sens de lecture arabe, partout où il apparaît sur la section et la page Transparence, y compris dans
  les textes lus par les lecteurs d'écran et la version imprimée.
- **FR-007** : Les numéros de membre, codes de carte, pourcentages et exercices DOIVENT garder leur ordre de lecture de
  gauche à droite dans une page arabe, y compris au milieu d'une phrase. Pour les exercices, la règle vaut pour les textes
  du bilan et de la vérification, pas pour le texte libre d'une actualité.
- **FR-008** : Les noms propres NE DOIVENT PAS être traduits ni transcrits par le site.
- **FR-009** : Un contenu sans traduction arabe DOIT être masqué sur les pages arabes ; le français n'est jamais utilisé en
  remplacement (SPEC 008 FR-010).
- **FR-010** : En arabe, le statut d'une carte DOIT s'afficher d'abord en arabe, puis en français, le second étant signalé
  comme français aux lecteurs d'écran.
- **FR-011** : Les textes arabes d'interface des quatre écrans DOIVENT être relus par une personne arabophone,
  `[À DÉSIGNER]` par le bureau, avant la mise en ligne. Une liste français / arabe, lisible sans accès au code, DOIT être
  fournie et conserver le nom du relecteur, la date et l'accord. La procédure de mise en production DOIT comporter ce
  point à cocher.
- **FR-012** : Les pages françaises correspondantes et les écrans du backoffice NE DOIVENT PAS changer d'aspect ni de
  contenu.
- **FR-013** : Les pages arabes DOIVENT respecter les règles transverses de la SPEC 008 (FR-016) : accessibilité WCAG 2.2
  AA, cibles tactiles d'au moins 44 × 44 px, aucun défilement horizontal de 360 à 1920 px.
- **FR-014** : La phrase arabe du nombre de dons DOIT s'accorder avec le nombre : formes distinctes pour 1, 2, 3 à 10, 11 à
  99, puis 100 et plus selon les deux derniers chiffres.

### Key Entities *(include if feature involves data)*

- **Page secondaire** : page publique autre que l'accueil (actualité, Transparence, vérification) ; existe dans une ou
  deux langues selon son contenu.
- **Liste de relecture** : textes d'interface des quatre écrans en français et en arabe, avec l'écran concerné, la
  correction éventuelle, le nom du relecteur et la date de l'accord. Document de travail, sans donnée du site.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** : Sur les pages disponibles dans les deux langues, 100 % des changements de langue mènent à la même page, en
  un seul geste.
- **SC-002** : Aucun changement de langue ne mène à une page introuvable.
- **SC-003** : Aucun texte français n'apparaît dans le contenu des quatre écrans arabes (hors en-tête et pied de page
  communs), sauf les noms propres, les codes et le statut bilingue de la carte.
- **SC-004** : Les quatre écrans arabes sont acceptés face à leurs huit planches, au téléphone et sur ordinateur, sans
  défilement horizontal de 360 à 1920 px.
- **SC-005** : Les quatre écrans arabes obtiennent au moins 95 sur 100 en accessibilité et affichent leur contenu principal
  en moins de 2,5 s sur mobile 4G lente comme sur ordinateur.
- **SC-006** : À la mise en ligne, 100 % des textes arabes d'interface des quatre écrans ont été relus et l'accord est
  consigné.

## Assumptions

- Les SPEC 008, 010, 015 et 021 sont livrées ; leurs pages, règles de publication et contenus sont réutilisés, sans
  nouvelle donnée ni nouvel écran de backoffice.
- L'accueil arabe (`Mobile-AR`, `Desktop-AR`), la page 404 (SPEC 010.1), la page de maintenance (SPEC 008.2) et la
  publication du bilan (SPEC 015.2) sont hors périmètre.
- L'en-tête et le pied de page sont communs à tout le site : leurs écarts éventuels avec les planches arabes sont signalés
  par `verification-maquette`, pas corrigés d'office ici.
- Les textes, chiffres, noms et photos des planches sont des exemples ; ils ne sont jamais recopiés comme contenu.

## Points ouverts

- **Relecteur des textes arabes** : `[À DÉSIGNER]` par le bureau (point ouvert n° 28). Nécessaire avant la mise en ligne.
