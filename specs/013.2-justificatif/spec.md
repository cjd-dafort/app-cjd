# Feature Specification: Visionneuse de justificatif (enfant de la SPEC 013)

**Feature Branch**: `013.2-justificatif`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "SPEC 013.2" — `docs/specs-input/013.2-justificatif/spec-input.md` (SPEC 013.2 —
Visionneuse de justificatif, enfant de la 013 FR-005 / FR-012, priorité P1, dépend de 013 et 003)

**Spec parente** : SPEC 013 — Caisse (`specs/013-caisse/`). La SPEC 013 a livré le dépôt du justificatif (photo ou
PDF), son stockage privé et son aperçu (« Ouvrir en grand » dans le détail d'une dépense). La présente spec **étend**
cet aperçu en une visionneuse plein écran ; elle ne change ni le dépôt, ni le stockage, ni les droits de lecture.

## Maquettes de référence *(mandatory for UI features)*

Une planche mobile (390 px) ET une planche desktop (1440 px) par écran ; même priorité, acceptées ensemble ; aucun
défilement horizontal de 360 à 1920 px.

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Justificatif en plein écran | `BO-Mobile-Justificatif` | `BO-PC-Justificatif` (avec l'opération liée) |

## Clarifications

### Session 2026-12-18

- Q: Que signifie « 1 sur N » quand une opération n'a qu'un justificatif actif ? → A: (hypothèse) une opération a un
  seul justificatif actif ; les justificatifs **remplacés** lors d'une correction restent archivés (SPEC 013) et
  forment avec lui la série parcourable. « N » compte donc le justificatif actuel et ses versions archivées, le plus
  récent en premier ; avec un seul fichier, aucun contrôle de navigation n'est affiché.
- Q: Depuis quels écrans la visionneuse s'ouvre-t-elle ? → A: (hypothèse) depuis tout écran qui affiche une vignette
  de justificatif : saisie, détail et validation d'une dépense, panneau « À valider », et la subvention (SPEC 015.1)
  une fois livrée ; la visionneuse est un composant partagé, sans logique propre à un écran.
- Q: Le téléchargement est-il ouvert à tout lecteur du justificatif ? → A: (hypothèse) oui : il suit les mêmes droits
  que la lecture (administrateur ou trésorier) ; il n'est pas inscrit au journal d'activité.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Lire un reçu avant de valider (Priority: P1)

Un administrateur ou un trésorier touche la vignette d'un justificatif (validation, détail d'opération, subvention) :
il s'ouvre en plein écran sur fond sombre, lisible et manipulable, pour vérifier le reçu avant de décider.

**Why this priority**: l'administrateur ne valide une dépense qu'après avoir lu son reçu ; sur téléphone, l'aperçu
actuel est trop petit pour lire un montant ou un cachet.

**Independent Test**: avec une dépense « À valider » portant une photo, ouvrir son justificatif, zoomer, pivoter,
télécharger, fermer ; refaire avec un PDF ; vérifier le retour exact à l'écran d'origine, sur téléphone et ordinateur.

**Acceptance Scenarios**:

1. **Given** une dépense avec un justificatif, **When** je touche sa vignette (téléphone ou ordinateur), **Then** le
   justificatif s'ouvre en plein écran sur fond sombre, avec « Fermer », « Télécharger » et, pour une image, les
   commandes de zoom et de rotation.
2. **Given** un justificatif image ouvert, **When** je zoome puis pivote, **Then** l'image suit (pincement ou molette,
   boutons +/−, rotation par quarts de tour) sans quitter le plein écran ; un retour à la taille d'origine est offert.
3. **Given** un justificatif PDF ouvert, **When** je le consulte, **Then** il est obligatoirement lisible dans la
   visionneuse (téléphone comme ordinateur, sans passer par un autre onglet), page par page avec zoom et défilement, et « Télécharger » enregistre le fichier d'origine.
4. **Given** la visionneuse ouverte, **When** j'appuie sur « Fermer » (ou la touche Échap), **Then** je reviens à
   l'écran d'origine dans le même état (défilement, saisie en cours, filtre) et le focus retourne à la vignette.
5. **Given** un écran d'ordinateur (≥ 1024 px), **When** j'ouvre le justificatif depuis le détail d'une opération,
   **Then** la visionneuse (BO-PC-Justificatif) montre à côté du fichier l'opération liée (libellé, compte, montant,
   auteur, date, statut) ; au téléphone (BO-Mobile-Justificatif) le plein écran est réservé au fichier.
6. **Given** un justificatif illisible ou introuvable, **When** la visionneuse tente de l'afficher, **Then** un message
   clair propose « Réessayer » et « Fermer », sans écran blanc.

---

### User Story 2 - Parcourir plusieurs justificatifs d'une opération (Priority: P1)

Quand une opération a plusieurs justificatifs (l'actuel et ses versions remplacées), je les parcours dans la
visionneuse avec l'indication « 1 sur N ».

**Why this priority**: exigence P1 de la spec d'origine ; sans elle, un reçu corrigé ferait perdre l'historique à
l'œil du contrôleur.

**Independent Test**: sur une dépense dont le justificatif a été remplacé une fois, ouvrir la visionneuse, lire
« 1 sur 2 », passer au suivant puis revenir, vérifier l'ordre et l'absence de contrôle quand il n'y en a qu'un.

**Acceptance Scenarios**:

1. **Given** une opération avec 2 justificatifs ou plus, **When** j'ouvre la visionneuse, **Then** le plus récent
   s'affiche avec « 1 sur N » et des commandes « Précédent » / « Suivant » (flèches du clavier et balayage tactile
   inclus).
2. **Given** le premier ou le dernier justificatif, **When** je tente d'aller au-delà, **Then** la commande est
   désactivée (pas de rebouclage) et le compteur reste exact.
3. **Given** une opération avec un seul justificatif, **When** j'ouvre la visionneuse, **Then** ni compteur ni
   commandes de navigation ne sont affichés.
4. **Given** je passe d'un justificatif à l'autre, **When** le suivant s'affiche, **Then** zoom et rotation repartent
   de leurs valeurs initiales et le compteur est annoncé aux lecteurs d'écran.

---

### User Story 3 - Accès réservé aux rôles autorisés (Priority: P1)

Le justificatif n'est servi qu'à un trésorier ou un administrateur connecté ; ni un éditeur, ni un visiteur, ni une
personne dont la session a expiré ne peuvent le lire ou le télécharger.

**Why this priority**: les reçus contiennent des données personnelles et financières (SPEC 013 FR-012).

**Independent Test**: demander l'adresse d'un justificatif sans session, avec un éditeur, avec un trésorier, avec un
administrateur ; observer 401, 403, 200, 200.

**Acceptance Scenarios**:

1. **Given** un visiteur sans session, **When** il demande l'adresse d'un justificatif, **Then** il reçoit 401 (ou 404)
   et jamais le fichier.
2. **Given** un éditeur connecté, **When** il demande cette adresse, **Then** il reçoit 403.
3. **Given** un trésorier ou un administrateur, **When** il l'ouvre ou le télécharge, **Then** le fichier est servi,
   sans mise en cache partagée ni conservation par le navigateur après fermeture de session.
4. **Given** une session qui expire pendant que la visionneuse est ouverte, **When** j'enchaîne zoom, navigation ou
   téléchargement, **Then** le message de reconnexion habituel s'affiche et rien du justificatif ne reste à l'écran
   une fois déconnecté.

### Edge Cases

- Photo très grande ou orientée par EXIF : affichée à l'endroit (l'orientation est déjà corrigée au dépôt, SPEC 003).
- PDF de plusieurs pages ou protégé/corrompu : message clair avec « Télécharger » toujours proposé ; jamais d'écran blanc.
- Connexion lente ou coupée à l'ouverture : indicateur de chargement, puis « Réessayer » ; la fermeture reste possible
  à tout moment.
- Téléphone en mode paysage ou écran redimensionné pendant l'affichage : la visionneuse se réadapte sans perdre le zoom
  ni la page courante, et sans défilement horizontal de la page elle-même.
- Opération annulée ou refusée : ses justificatifs restent consultables en lecture seule, avec le statut visible sur
  ordinateur.
- Justificatif absent d'une dépense (cas des anciennes données) : aucune vignette cliquable, donc pas de visionneuse.
- Ouverture de plusieurs visionneuses : une seule à la fois ; le retour arrière du navigateur ferme la visionneuse
  (et non l'écran d'origine).
- Contenu d'un justificatif jamais exécuté ni interprété comme page : il s'affiche uniquement comme image ou document.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le justificatif DOIT n'être servi, à la lecture comme au téléchargement, qu'à un trésorier ou un
  administrateur connecté ; sinon 401 sans session, 403 pour un autre rôle, jamais le fichier (SPEC 013 / FR-012).
- **FR-002**: Plusieurs justificatifs d'une même opération (l'actuel et ses versions remplacées, FR-007 de la SPEC 013)
  DOIVENT être parcourables dans la visionneuse (« 1 sur N », précédent / suivant), le plus récent en premier ; avec
  un seul fichier, ni compteur ni navigation.
- **FR-003**: Toucher la vignette d'un justificatif, depuis tout écran qui en affiche une, DOIT l'ouvrir en plein écran
  sur fond sombre, au téléphone comme sur ordinateur, dans un composant de visionneuse unique et partagé.
- **FR-004**: Pour une image, la visionneuse DOIT permettre le zoom (pincement, molette, boutons), le déplacement de
  l'image zoomée, la rotation par quarts de tour et le retour à la taille d'origine ; pour un PDF, la lecture OBLIGATOIRE dans la visionneuse, page par
  page avec zoom.
- **FR-005**: La visionneuse DOIT proposer « Télécharger » (fichier d'origine) et « Fermer » (touche Échap incluse) ;
  « Fermer » ramène à l'écran d'origine dans son état, et rend le focus à la vignette.
- **FR-006**: Sur ordinateur (≥ 1024 px), la visionneuse DOIT afficher l'opération liée (libellé, compte, montant,
  auteur, date, statut) à côté du fichier, conformément à BO-PC-Justificatif ; au téléphone, conformément à
  BO-Mobile-Justificatif, le plein écran ne montre que le fichier et ses commandes.
- **FR-007**: En cas d'échec de chargement, la visionneuse DOIT afficher un message clair avec « Réessayer » et
  « Fermer », et conserver « Télécharger » pour un PDF illisible.
- **FR-008**: La visionneuse DOIT être accessible : rôle de boîte de dialogue modale, focus piégé puis rendu, commandes
  nommées et utilisables au clavier, alternative textuelle du justificatif, annonce de « n sur N », contraste conforme
  sur fond sombre, et respect de la préférence « réduire les animations ».
- **FR-009**: Les libellés de la visionneuse sont ceux du backoffice (français) ; la disposition DOIT être correcte en
  écriture de droite à gauche (propriétés logiques ; commandes précédent/suivant et barre d'outils inversées).
- **FR-010**: La lecture et le téléchargement DOIVENT rester sans mise en cache partagée (réponse privée, non
  conservée) ; la visionneuse ne conserve aucune copie du fichier au-delà de la session et n'écrit ni le contenu ni
  l'adresse du justificatif dans le journal d'activité ni dans les traces du navigateur.
- **FR-011**: La spec ne DOIT introduire aucune nouvelle donnée ni aucun nouveau droit : dépôt, remplacement, rattachement
  et stockage restent ceux de la SPEC 013.

### Key Entities

- **Justificatif** (existant, SPEC 013) : fichier privé (image ou PDF) lié à une opération ; type, poids, date, auteur
  du dépôt ; peut avoir été remplacé par une version plus récente, conservée.
- **Série de justificatifs d'une opération** : l'actuel et ses versions remplacées, ordonnés du plus récent au plus
  ancien ; c'est ce que parcourt la visionneuse.
- **Opération liée** (existant) : dépense ou recette dont le justificatif est ouvert ; affichée en contexte sur
  ordinateur.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un administrateur ouvre le justificatif d'une dépense depuis sa vignette en un seul geste et en moins de
  2 secondes sur connexion 4G lente, sur téléphone comme sur ordinateur.
- **SC-002**: Sur un reçu photographié, un administrateur lit le montant et la date au zoom sans quitter l'écran, dans
  100 % des cas de test (images de 1 à 15 Mo).
- **SC-003**: 100 % des demandes de justificatif sans session reçoivent 401, de la part d'un éditeur 403 ; aucun
  fichier n'est servi hors administrateur et trésorier (test automatisé).
- **SC-004**: Avec N justificatifs, on atteint n'importe lequel en au plus N − 1 actions, et le compteur affiché est
  exact dans 100 % des cas.
- **SC-005**: « Fermer » ramène l'utilisateur à l'écran d'origine dans le même état dans 100 % des parcours testés
  (saisie en cours conservée).
- **SC-006**: Écran validé en mobile (390 px) ET desktop (1440 px), sans défilement horizontal de 360 à 1920 px,
  accessibilité ≥ 95 (Lighthouse), disposition RTL vérifiée.

## Assumptions

- Le dépôt, le stockage privé et l'aperçu existants (SPEC 013, SPEC 003) sont réutilisés ; la route de lecture
  actuelle, déjà réservée à l'administrateur et au trésorier, sert aussi le téléchargement.
- « N justificatifs » = justificatif actuel + versions remplacées ; il n'y a pas de pièces jointes multiples
  simultanées dans la SPEC 013 et cette spec n'en ajoute pas.
- Les justificatifs d'une subvention (SPEC 015.1) réutiliseront la visionneuse quand cette spec sera livrée ; ils ne
  sont pas testés ici faute d'écran.
- Lecture par identifiant : tout administrateur ou trésorier lit un justificatif par son identifiant (UUID v7 non devinable), sans contrôle par opération ; les deux rôles ont le même périmètre sur la caisse (SPEC 013 / FR-012). À revoir si les rôles se différencient.
- Sur le détail d'une opération, une ligne « N justificatifs, dont N−1 remplacés » signale la série ; la saisie propose « Voir » pour relire le justificatif joint avant d'enregistrer.
- Pas de retouche (recadrage, annotation), d'impression ni de partage externe du justificatif : hors périmètre.
- Les planches `BO-Mobile-Justificatif` et `BO-PC-Justificatif` de l'artifact font foi ; si elles sont illisibles à la
  planification, le signaler plutôt que d'inventer.

## Dépendances

- SPEC 013 (caisse : justificatifs, détail et validation d'une dépense), SPEC 003 (stockage privé, nettoyage des
  photos).
