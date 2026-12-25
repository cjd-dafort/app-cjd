# Feature Specification: Site public (landing page FR / AR)

**Feature Branch**: `008-site-public`

**Created**: 2026-10-12

**Status**: Draft

**Input**: User description: "docs/specs-input/008-site-public/spec-input.md (SPEC 008 — priorité P1, dépend des SPEC 002 à 007 ; la section transparence dépend de la SPEC 015 et ne bloque pas le MVP)"

## Maquettes de référence

Source primaire : artifact de maquettes, planches `project/<nom>.dc.html` (lues le 2026-10-12). Le site public existe en quatre planches : mobile et desktop, en français et en arabe. Les deux formats ont la même priorité (constitution, principe II).

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Page d'accueil complète en français (en-tête, accroche, constat, actions, qui sommes-nous, équipe, nous soutenir, partenaires, contact, pied de page) | `Main` | `Desktop` |
| Page d'accueil complète en arabe (RTL) | `Mobile-AR` | `Desktop-AR` |
| Menu de navigation ouvert | `Main` (menu déroulant) | `Desktop` (barre de navigation) |
| Section « Transparence » | `Site-Transparence` | `Site-Transparence-Desktop` |
| Édition du bloc « Qui sommes-nous » dans le backoffice | *(pas de planche — voir Hypothèses)* | *(pas de planche — voir Hypothèses)* |

Les sections déjà livrées (accroche SPEC 004, constat SPEC 005, actions SPEC 006, équipe et partenaires SPEC 007, numéros de don SPEC 002) sont assemblées ici dans l'ordre de la maquette ; cette spec ne les redéfinit pas. Elle ajoute l'en-tête, la navigation, le sélecteur de langue, « Qui sommes-nous », le bloc de contact et le pied de page, le référencement, le partage et les comportements transverses.

## Clarifications

### Session 2026-10-12

Réponses prises par défaut (appuyées sur la spec fonctionnelle, la constitution et la maquette) ; réexaminables par le bureau.

- Q: « Qui sommes-nous » (texte, vision, missions) est-il modifiable dans le backoffice ou fixe en V1 ? → A: Modifiable (point 9 des questions ouvertes de la spec fonctionnelle). La SPEC 004 étant déjà livrée sans ce bloc, il est ajouté par la présente spec, en paires FR / AR, avec le même principe que les SPEC 004 à 007 (rien d'inventé : repère provisoire si vide).
- Q: Mesure d'audience ? → A: Aucune en V1 (point 10 des questions ouvertes) : aucun cookie, aucun traceur, aucun script tiers. Un outil sans cookie pourra être ajouté par une spec ultérieure.
- Q: Le formulaire de contact fait-il partie de cette spec ? → A: Non : le formulaire est décrit en SPEC 009. Ici, la section « Contact » réserve son emplacement, affiche les coordonnées (SPEC 002) et le lien WhatsApp.
- Q: Où mène « Devenir bénévole » (bouton secondaire de l'accroche) ? → A: À la section « Contact » (lien fixe, SPEC 004 FR-010) ; « Faire un don » mène à « Nous soutenir ».
- Q: Que fait la page quand la langue du navigateur n'est ni l'arabe ni le français ? → A: Redirection vers `/fr`. Seul un navigateur dont la langue préférée est l'arabe est redirigé vers `/ar`.
- Q: Quels liens contiennent la navigation de l'en-tête et celle du pied de page ? → A: Comme la maquette. En-tête : « Le constat », « Nos actions », « Qui sommes-nous ? », « L'équipe », « Contact », puis « Faire un don » en bouton ; « Transparence » s'ajoute avant « Contact » si un bilan est publié. Pied de page : « Le constat », « Nos actions », « Qui sommes-nous ? », « Nous soutenir ». Aucune page « mentions légales » ni « confidentialité » en V1 (le site ne dépose ni cookie ni traceur et le formulaire relève de la SPEC 009) ; le pied de page affiche le nom de l'association, le récépissé (paramètres) et le copyright.
- Q: Quelles limites de longueur pour le bloc « Qui sommes-nous » ? → A: Titre 90 caractères, texte de présentation 400, vision 220, zone d'action 80, mission 80 ; huit missions au plus. Un dépassement est refusé à l'enregistrement, avec un compteur visible (même principe que la SPEC 004).
- Q: Où se trouve l'écran d'édition dans le backoffice ? → A: Une entrée de navigation « Qui sommes-nous », à côté de « Bureau et partenaires », réservée aux administrateurs en écriture (lecture seule pour les éditeurs).
- Q: D'où viennent le titre, la description et la photo de l'aperçu de partage ? → A: Du contenu publié : titre = nom de l'association (paramètres) suivi du titre de l'accroche ; description = texte d'introduction de l'accroche ; image = photo de l'accroche. Si l'accroche n'est pas publiée, le titre se limite au nom de l'association, sans image ni description inventées.
- Q: Quelle année affiche le copyright ? → A: L'année en cours au moment du rendu (jamais figée dans le code).
- Q: La section « Transparence » est-elle dans cette spec ? → A: Seul son emplacement et sa règle d'affichage (absente tant qu'aucun bilan n'est publié) le sont ; son contenu relève de la SPEC 015.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Comprendre le club en 30 secondes (Priority: P1)

Un visiteur arrive sur le site depuis un téléphone, en 4G lente, et comprend ce que fait le club sans rien chercher.

**Why this priority**: c'est la raison d'être du site ; la majorité des visiteurs viennent d'un lien partagé sur mobile.

**Independent Test**: ouvrir le site sur un téléphone en 4G lente ; l'accroche, la photo et les deux boutons sont visibles en moins de 2,5 s.

**Acceptance Scenarios**:

1. **Given** un navigateur dont la langue préférée est l'arabe, **When** j'ouvre `/`, **Then** je suis redirigé vers `/ar` ; avec toute autre langue, vers `/fr`.
2. **Given** la page ouverte, **When** je fais défiler, **Then** je vois dans l'ordre : accroche, constat et résultats, actions par année, qui sommes-nous, l'équipe, nous soutenir (dons et partenariat), partenaires, contact, pied de page ; la section « Transparence » s'insère après « Nous soutenir » seulement si un bilan est publié.
3. **Given** la section des résultats qui entre à l'écran, **When** elle devient visible, **Then** les nombres s'animent de 0 à leur valeur ; si mon appareil demande de réduire les animations, ils s'affichent directement à leur valeur finale.
4. **Given** un écran de 1024 px ou plus, **When** la page s'affiche, **Then** la mise en page « Desktop » des maquettes s'applique ; en dessous, la mise en page mobile.
5. **Given** un écran de 360 à 1920 px de large, **When** je parcours la page, **Then** il n'y a aucun défilement horizontal.

---

### User Story 2 - Changer de langue (Priority: P1)

Un visiteur bascule entre français et arabe sans perdre sa place sur la page.

**Why this priority**: le site est bilingue à égalité ; une grande partie du village lit en arabe.

**Independent Test**: sur la section « Nos actions » en français, toucher « عربي » ; la même section s'affiche en arabe, de droite à gauche.

**Acceptance Scenarios**:

1. **Given** une section affichée en français (par exemple `/fr#actions`), **When** je touche « عربي », **Then** la même section s'affiche en arabe, de droite à gauche, et l'URL devient `/ar#actions` ; l'inverse vaut pour « FR ».
2. **Given** un contenu sans traduction arabe publiée, **When** la page `/ar` s'affiche, **Then** cet élément est masqué (jamais affiché en français au milieu de l'arabe).
3. **Given** chaque page, **Then** elle porte `lang` et `dir` corrects (`fr`/`ltr`, `ar`/`rtl`) et des balises `hreflang` réciproques vers l'autre langue.
4. **Given** la page arabe, **Then** aucun libellé d'interface ni aucune marge ne dépend d'un côté physique : tout est en propriétés logiques.

---

### User Story 3 - Faire un don (Priority: P1)

Un donateur, sur le site, trouve en un geste les numéros Bankily et Masrvi et le nom du bénéficiaire, et copie un numéro.

**Why this priority**: les dons financent les sessions de soutien ; c'est le parcours le plus important pour le club (SC-002).

**Independent Test**: depuis le haut de la page, toucher « Faire un don », puis « Copier » à côté d'un numéro ; le numéro est dans le presse-papiers.

**Acceptance Scenarios**:

1. **Given** le haut de la page, **When** je touche « Faire un don » (en-tête ou accroche), **Then** je descends au bloc des dons, qui montre les numéros Bankily et Masrvi et le bénéficiaire.
2. **Given** un numéro de don, **When** je touche « Copier » à côté, **Then** le numéro est copié et le bouton affiche « Copié » pendant 2 s, avec une annonce aux lecteurs d'écran.
3. **Given** un numéro de don non renseigné dans les paramètres, **When** le bloc s'affiche, **Then** un repère provisoire apparaît à la place du numéro, sans bouton « Copier ».
4. **Given** le bloc « Nous soutenir », **Then** il présente aussi les publics cibles et le bouton « Proposer un partenariat » (SPEC 007).

---

### User Story 4 - Parcourir les actions (Priority: P1)

Un visiteur consulte les actions du club année par année.

**Why this priority**: les actions prouvent le sérieux du club auprès des parents et des partenaires.

**Independent Test**: choisir l'onglet « 2024-2025 » ; seules les actions de cette année s'affichent, la mise en avant en premier.

**Acceptance Scenarios**:

1. **Given** plusieurs années publiées, **When** je choisis l'onglet « 2024-2025 », **Then** seules les actions de cette année s'affichent, l'action mise en avant en premier.
2. **Given** JavaScript désactivé, **When** la page s'affiche, **Then** les onglets deviennent une liste complète de toutes les années, et tout le contenu reste lisible.

---

### User Story 5 - Contacter le club (Priority: P1)

Un parent, un bénévole ou un partenaire joint le club par WhatsApp ou par les coordonnées affichées ; le formulaire relève de la SPEC 009.

**Why this priority**: WhatsApp est le canal habituel du club à Dafort.

**Independent Test**: toucher « Écrire sur WhatsApp » ; WhatsApp s'ouvre vers le téléphone principal avec un message prérempli dans la langue de la page.

**Acceptance Scenarios**:

1. **Given** la section « Contact » en français ou en arabe, **When** je touche « Écrire sur WhatsApp », **Then** WhatsApp s'ouvre vers le téléphone principal des paramètres, avec un message prérempli dans la langue de la page.
2. **Given** un téléphone principal non renseigné, **Then** le lien WhatsApp est masqué (SPEC 002 FR-010).
3. **Given** la section « Contact », **Then** elle affiche, selon ce qui est renseigné dans les paramètres : téléphone, e-mail public, siège dans la langue de la page ; un champ vide est masqué ou remplacé par son repère provisoire.
4. **Given** la section « Contact », **Then** un emplacement est réservé au formulaire de la SPEC 009 ; tant qu'il n'est pas livré, il n'affiche rien de trompeur (ni formulaire inactif, ni promesse de réponse).

---

### User Story 6 - Partager le site (Priority: P2)

Un visiteur partage le lien sur WhatsApp ou Facebook ; l'aperçu est soigné et dans la langue du lien.

**Why this priority**: le bouche-à-oreille numérique est le principal canal de diffusion.

**Independent Test**: coller le lien `/ar` dans un aperçu de lien ; titre, description et photo de l'accroche apparaissent en arabe.

**Acceptance Scenarios**:

1. **Given** le lien `/fr` ou `/ar`, **When** il est partagé, **Then** l'aperçu montre le titre, la description et la photo de l'accroche dans la langue du lien.
2. **Given** les moteurs de recherche, **Then** le site fournit un `sitemap.xml` (les deux langues, avec leurs alternatives), un `robots.txt` et des données structurées `NGO` (schema.org) ; la section « Transparence » n'y figure que si un bilan est publié.
3. **Given** une page en aperçu non publié (jeton d'aperçu, SPEC 004 à 006), **Then** elle demande aux moteurs de ne pas l'indexer.

---

### User Story 7 - Savoir qui est le club (Priority: P2)

Un visiteur lit « Qui sommes-nous » : texte de présentation, vision, missions et fiche de l'association. Un administrateur peut modifier ces textes sans développeur.

**Why this priority**: elle rassure les parents et les partenaires ; ses textes changent rarement, ce qui la place après le parcours principal.

**Independent Test**: modifier la vision FR dans le backoffice ; le site `/fr#about` la montre dans la minute.

**Acceptance Scenarios**:

1. **Given** la section « Qui sommes-nous » publiée, **When** elle s'affiche, **Then** elle montre un titre, un texte de présentation, la vision, la liste des missions et la fiche (création, siège, récépissé, zone d'action).
2. **Given** l'écran « Qui sommes-nous » du backoffice (administrateur), **When** je modifie le titre, le texte, la vision, les missions ou la zone d'action, en FR et AR, et que j'enregistre, **Then** le site reflète le changement dans la minute.
3. **Given** un éditeur (non administrateur), **When** il ouvre l'écran, **Then** les textes sont visibles en lecture seule.
4. **Given** les missions, **When** j'en ajoute, retire ou réordonne, **Then** la liste du site suit ; huit missions au plus (au-delà, l'enregistrement est refusé).
5. **Given** la création, le siège et le récépissé, **Then** ils proviennent des paramètres (SPEC 002) et ne sont pas ressaisis ici ; la zone d'action est un texte FR / AR de cet écran.
6. **Given** un champ vide dans la langue affichée, **Then** un repère provisoire apparaît pour les champs obligatoires (titre, texte, vision), et les champs facultatifs vides (zone d'action, mission sans traduction AR) sont masqués, jamais remplacés par l'autre langue.

---

### Edge Cases

- **JavaScript désactivé ou en échec** : tout le contenu reste lisible (rendu serveur) ; seuls les onglets d'années deviennent une liste complète ; le bouton « Copier » est remplacé par le numéro en texte sélectionnable.
- **API indisponible** : le serveur sert la dernière version mise en cache ; à défaut, une page « Site en maintenance » avec le lien WhatsApp (si le téléphone est connu) est servie avec un statut d'indisponibilité temporaire.
- **Repères provisoires `[…]`** : affichés en l'état (constitution, principe V) ; jamais de donnée inventée.
- **Sigle « C.J.D. » en arabe** (en-tête du site et page introuvable) : il se lit de gauche à droite, point final après le D, et reste aligné au début de la ligne.
- **Écrans larges** : mise en page « Desktop » à partir de 1024 px.
- **Navigateur sans presse-papiers** : si la copie échoue, le numéro est sélectionné pour une copie manuelle et le bouton n'affiche pas « Copié ».
- **Langue demandée inconnue** (`/de`) : page « introuvable » dans la langue par défaut.
- **Ancre inconnue** (`/fr#xyz`) : la page s'ouvre en haut, sans erreur.
- **Aucune action publiée, aucun membre, aucun partenaire** : la section concernée affiche son repère provisoire (ou est masquée si facultative, comme « Partenaires » — voir SPEC 007) ; la navigation ne mène jamais à une section absente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le site DOIT exister en deux versions, `/fr` et `/ar`, avec `lang` et `dir` corrects, des balises `hreflang` réciproques et un sélecteur de langue qui conserve la section en cours (ancre).
- **FR-002**: Le site DOIT afficher, dans cet ordre : en-tête (logo, navigation, langue, « Faire un don »), accroche, constat, actions, qui sommes-nous (texte, vision, missions, fiche : création, siège, récépissé, zone d'action), équipe, nous soutenir (dons, publics cibles, « Proposer un partenariat »), transparence (si un bilan est publié, SPEC 015), partenaires, contact, pied de page (réseaux, liens, mentions).
- **FR-003**: Tous les contenus DOIVENT venir de l'API publique (SPEC 002 à 007, 010, 015) ; seuls les libellés d'interface (navigation, boutons fixes) sont dans les fichiers de traduction du site.
- **FR-004**: Les animations d'apparition au défilement et les compteurs DOIVENT être désactivés si l'appareil demande de réduire les animations ; le contenu final est alors affiché d'emblée.
- **FR-005**: Le site DOIT fournir : titre et description par langue, balises Open Graph et Twitter (titre, description, photo de l'accroche), `sitemap.xml`, `robots.txt`, données structurées `NGO` (schema.org). Un aperçu non publié DOIT être marqué « ne pas indexer ». Titre = nom de l'association + titre de l'accroche ; description = texte d'introduction de l'accroche ; image = photo de l'accroche ; sans accroche publiée, seul le nom de l'association est utilisé.
- **FR-006**: Le site DOIT proposer la section « Qui sommes-nous » avec un titre, un texte de présentation, une vision, une liste de missions et une zone d'action, saisis en paires FR / AR dans le backoffice par un administrateur ; la création, le siège et le récépissé viennent des paramètres du site (SPEC 002). Les modifications sont publiées immédiatement, sans brouillon (visibles au plus 60 secondes après l'enregistrement). Limites : titre 90 caractères, texte 400, vision 220, zone d'action 80, mission 80, huit missions au plus ; un dépassement est refusé avec un compteur visible. Les éditeurs voient l'écran en lecture seule.
- **FR-007**: Le site NE DOIT déposer aucun cookie et ne charger aucun traceur ni script tiers ; il n'y a aucune mesure d'audience en V1. Les polices et images sont servies par le site lui-même.
- **FR-008**: Le sélecteur de langue DOIT rester utilisable sans JavaScript (simple lien vers l'autre langue) ; avec JavaScript, il conserve l'ancre courante. Sans JavaScript, le lien mène au haut de l'autre page (le serveur ne connaît pas l'ancre).
- **FR-009**: La navigation de l'en-tête et du pied de page DOIT ne proposer que des sections présentes sur la page ; chaque lien mène à son ancre. En-tête : Le constat, Nos actions, Qui sommes-nous ?, L'équipe, (Transparence si publiée,) Contact, et le bouton « Faire un don » qui mène à « Nous soutenir ». Pied de page : Le constat, Nos actions, Qui sommes-nous ?, Nous soutenir, réseaux sociaux et WhatsApp (selon les paramètres renseignés), nom de l'association, récépissé et copyright de l'année en cours. Aucune page « mentions légales » en V1. Sur mobile, la navigation s'ouvre dans un menu accessible au clavier et aux lecteurs d'écran (bouton avec état déplié, fermeture par Échap et au choix d'un lien).
- **FR-010**: Un contenu sans traduction arabe publiée DOIT être masqué sur `/ar` ; un champ obligatoire vide dans la langue affichée DOIT produire un repère provisoire visible ; le texte de l'autre langue n'est jamais utilisé en repli.
- **FR-011**: Le lien WhatsApp DOIT pointer vers le téléphone principal des paramètres, avec un message prérempli dans la langue de la page, et être masqué si le téléphone est vide.
- **FR-012**: Les numéros de don DOIVENT s'afficher en texte groupé avec un bouton « Copier » (SPEC 002 FR-014) ; l'état « Copié » dure 2 s et est annoncé aux lecteurs d'écran.
- **FR-013**: La section « Transparence » NE DOIT être rendue, ni figurer dans la navigation, le plan du site ou `sitemap.xml`, que si un bilan est publié ; tant que la SPEC 015 n'est pas livrée, elle est absente.
- **FR-014**: Le serveur DOIT servir le contenu rendu : la page reste lisible sans JavaScript, et une panne passagère de l'API est masquée par la dernière version en cache ; à défaut de cache, une page « Site en maintenance » est servie avec un statut signalant l'indisponibilité temporaire.
- **FR-015**: Les réponses de pages DOIVENT pouvoir être mises en cache brièvement (au plus une minute avant revalidation) afin qu'une publication soit visible au plus 60 secondes plus tard.
- **FR-016**: Le site DOIT respecter les règles transverses : bilingue à égalité, écriture de droite à gauche par propriétés logiques, mobile et desktop à égalité (bascule à 1024 px), accessibilité WCAG 2.2 AA (repères de page, ordre de tabulation, focus visible, cibles tactiles d'au moins 44 × 44 px, contrastes).
- **FR-017**: Les textes saisis dans le backoffice pour « Qui sommes-nous » DOIVENT être affichés comme du texte brut ; les caractères de contrôle et les caractères invisibles qui inversent le sens d'écriture DOIVENT être refusés à l'enregistrement ; chaque enregistrement DOIT être inscrit au journal d'activité.
- **FR-018**: L'écran « Qui sommes-nous » du backoffice DOIT exister en version mobile et desktop, sans défilement horizontal de 360 à 1920 px, avec des erreurs affichées à côté des champs et un enregistrement atomique.

### Key Entities *(include if feature involves data)*

- **Bloc « Qui sommes-nous »**: unique ; titre, texte de présentation, vision, zone d'action, chacun en paire FR / AR ; auteur et date de dernière modification.
- **Mission**: libellé en paire FR / AR, position dans la liste ; rattachée au bloc.
- **Page publique (rendue)**: assemblage, par langue, des contenus publics des SPEC 002 à 007 et du bloc « Qui sommes-nous » ; aucune donnée propre.
- **Métadonnées de partage**: titre, description et image par langue, déduits du contenu publié (accroche, paramètres).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sur `/fr` et `/ar`, en « mobile 4G lente » et en « desktop », le contenu principal est affiché en moins de 2,5 s et l'accessibilité atteint au moins 95 sur 100 (NFR-01 à NFR-03, contrôlés à chaque intégration).
- **SC-002**: Un visiteur trouve un numéro de don en un geste depuis le haut de la page, et le copie en un geste de plus.
- **SC-003**: 0 erreur d'accessibilité automatisée sur les deux langues et les deux formats.
- **SC-004**: Aucun cookie n'est déposé et aucune requête ne part vers un domaine tiers lors d'un parcours complet de la page.
- **SC-005**: Un administrateur modifie la vision ou une mission, en FR et en AR, et la voit sur le site en moins d'une minute, au téléphone comme sur ordinateur.
- **SC-006**: 100 % des contenus sans traduction arabe publiée sont absents de `/ar` (aucun français dans une page arabe hors noms propres et repères provisoires).
- **SC-007**: Le basculement de langue conserve la section affichée dans 100 % des cas ; aucun défilement horizontal de 360 à 1920 px.

## Assumptions

- Les SPEC 001 à 007 sont livrées ; les points d'API publics utilisés sont ceux qu'elles exposent (paramètres, accroche, constat, actions, équipe, partenaires, publics cibles).
- Le bloc « Qui sommes-nous » est ajouté ici (la SPEC 004 étant déjà fusionnée) ; il suit la publication immédiate de la SPEC 007 : un texte de présentation court ne justifie pas le cycle brouillon / aperçu / publication de l'accroche. À confirmer par le bureau.
- Aucune planche backoffice n'existe pour l'écran « Qui sommes-nous » : il est construit avec les composants et jetons existants, sur le modèle des écrans « Bureau » et « Paramètres », et signalé comme tel dans le compte rendu.
- Le formulaire de contact (SPEC 009), les actualités (SPEC 010) et la transparence (SPEC 015) sont livrés plus tard ; leurs emplacements sont préparés sans contenu inventé.
- Le nom de domaine du site reste `[DOMAINE]` : les URL absolues du plan du site, des balises de partage et des données structurées sont dérivées d'un réglage de déploiement, jamais codées en dur.
- Les valeurs de la fiche (création, siège, récépissé) affichées dans les maquettes (13 mai 2025, Nouakchott, FA 0100003) sont des exemples : seules les valeurs saisies dans les paramètres sont affichées, sinon un repère `[À CONFIRMER]`.
- La mesure d'audience est hors périmètre de la V1.
