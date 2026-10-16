# Feature Specification: Formulaire de contact et messagerie

**Feature Branch**: `009-contact-messagerie`

**Created**: 2026-10-12

**Status**: Draft

**Input**: User description: "docs/specs-input/009-contact-messagerie/spec-input.md (SPEC 009 — priorité P1, dépend des SPEC 001, 002 et 008)"

## Maquettes de référence

Source primaire : artifact de maquettes, planches `project/<nom>.dc.html` (lues le 2026-10-12). Les deux formats ont la même priorité (constitution, principe II).

| Écran | Mobile (390 px) | Desktop (1440 px) |
|---|---|---|
| Formulaire de contact et écran « Merci, votre message est envoyé » (section « Contact » du site, FR) | `Main` | `Desktop` |
| Même formulaire en arabe (RTL) | `Mobile-AR` | `Desktop-AR` |
| Liste des messages (recherche, filtres Tous / Non lus / Traités, Export CSV) | `BO-Mobile-Messages` | `BO-PC-Messages` (liste à gauche) |
| Détail d'un message (contact, texte, répondre, marquer comme traité, note interne, supprimer) | `BO-Mobile-Message` | `BO-PC-Messages` (volet de droite) |

Sur desktop, la liste et le détail sont côte à côte (liste, puis détail du message sélectionné) ; sur mobile, ce sont deux écrans (liste, puis détail avec retour). La navigation « Messages » existe déjà dans la coque du backoffice (SPEC 016). L'emplacement du formulaire dans la section « Contact » est réservé par la SPEC 008 (US5, scénario 4).

## Clarifications

### Session 2026-10-12

Réponses prises par défaut (appuyées sur la spec fonctionnelle, la constitution et la maquette) ; réexaminables par le bureau.

- Q: Durée de conservation des messages traités (FR-007 d'origine, « 12 mois ? ») ? → A: 12 mois après le traitement, puis suppression automatique. Les messages non traités ne sont jamais supprimés automatiquement. La durée est une constante de la spec, modifiable par une spec ultérieure ; à confirmer par le bureau.
- Q: Quel délai de réponse afficher sur l'écran « Merci » ? → A: Le délai n'est pas connu (spec fonctionnelle, question ouverte n° 12 : `[DÉLAI À CONFIRMER]`). En V1, l'écran affiche le repère `[DÉLAI À CONFIRMER]` tant qu'aucune valeur n'est fournie ; le texte est un libellé du site (fr.json / ar.json), le bureau le remplace par la phrase validée. Aucun délai n'est inventé.
- Q: Un message « Lu » est-il distinct de « Traité » ? → A: Oui. Un message passe de « Nouveau » à « Lu » quand un membre de l'équipe l'ouvre ; « Traité » est un choix explicite, réversible (retour à « Lu »).
- Q: Qui peut traiter, noter, supprimer, exporter ? → A: Administrateurs et éditeurs : lire, répondre, marquer traité, noter. Suppression et export CSV : administrateurs seulement (le trésorier n'a pas accès aux messages).
- Q: Que fait le « refus silencieux » face au spam ? → A: Le visiteur voit l'écran « Merci » comme pour un envoi valide, mais rien n'est enregistré ni envoyé ; l'événement est journalisé côté serveur sans le contenu du message.
- Q: Le champ de recherche de la maquette (« Rechercher un nom, un mot… ») fait-il partie de la spec ? → A: Oui, en priorité P2 avec les filtres : recherche dans le nom et le texte du message.
- Q: Quelle langue pour la formule d'accueil des réponses ? → A: Celle du site d'où vient le message (FR ou AR). Les textes sont des libellés du backoffice, sans contenu inventé (nom de l'association tiré des paramètres).
- Q: Que compte la limite de 3 envois par IP et par heure ? → A: Tout envoi qui arrive au serveur (valide, invalide ou piégé) compte, pour que le spam ne puisse pas contourner la limite par des envois mal formés ; un envoi refusé par la limite ne la prolonge pas. La limite est par adresse IP et par heure glissante.
- Q: Deux membres modifient la note interne en même temps ? → A: La dernière écriture gagne, mais le détail affiche qui a modifié la note en dernier et quand ; pas de fusion. Le statut, lui, est changé par une action explicite et idempotente (marquer traité deux fois laisse un seul « traité par »).
- Q: Qui reçoit la copie e-mail ? → A: L'adresse « Adresse de réception des messages du formulaire » des paramètres (SPEC 002). Tant qu'elle n'est pas renseignée, le message est enregistré, la copie n'est pas envoyée et le backoffice le signale.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Envoyer un message depuis le site (Priority: P1)

Un parent, un futur bénévole, un donateur ou un partenaire écrit au club depuis la section « Contact » du site, en français ou en arabe, sans compte et sans CAPTCHA.

**Why this priority**: c'est le seul canal écrit du site ; WhatsApp ne convient pas à tous les partenaires (ONG, entreprises, institutions).

**Independent Test**: remplir le formulaire sur `/ar`, envoyer ; le message apparaît dans le backoffice et une copie arrive par e-mail.

**Acceptance Scenarios**:

1. **Given** le formulaire rempli (nom complet, e-mail ou téléphone, « Vous êtes », message), **When** j'envoie, **Then** le bouton passe à « Envoi… » puis l'écran « Merci, votre message est envoyé » s'affiche avec le délai de réponse (ou son repère `[DÉLAI À CONFIRMER]`).
2. **Given** un champ vide ou invalide, **When** j'envoie, **Then** l'erreur s'affiche sous le champ concerné, le focus va sur le premier champ en erreur, et rien n'est envoyé.
3. **Given** un échec d'envoi (réseau), **When** la réponse n'arrive pas, **Then** mon texte est conservé et le message « L'envoi a échoué. Réessayez ou écrivez-nous sur WhatsApp » s'affiche (le lien WhatsApp est masqué si le téléphone principal n'est pas renseigné).
4. **Given** le formulaire affiché, **Then** une mention d'information indique l'usage des données (qui lit le message, à quoi il sert, combien de temps il est conservé).
5. **Given** le site en arabe, **Then** le formulaire, ses libellés, ses erreurs et l'écran « Merci » sont en arabe, de droite à gauche ; un e-mail ou un numéro reste lisible de gauche à droite dans son champ.

---

### User Story 2 - Traiter les messages (Priority: P1)

Un membre de l'équipe (administrateur ou éditeur) lit les messages, répond en deux gestes et suit ce qui est traité.

**Why this priority**: sans traitement, le formulaire est une promesse non tenue.

**Independent Test**: envoyer un message depuis le site ; dans le backoffice, il est en tête de liste, « Nouveau » ; le marquer « Traité » le sort des « Non lus ».

**Acceptance Scenarios**:

1. **Given** un message qui arrive, **Then** il apparaît en tête de liste, marqué « Nouveau » (pastille et nom en gras), et le compteur de l'onglet « Messages » augmente.
2. **Given** la liste, **When** j'ouvre un message, **Then** je vois : nom, profil, date et heure de réception, langue du site, contact, texte, et les boutons de réponse ; il passe de « Nouveau » à « Lu » et le compteur diminue.
3. **Given** un message dont le contact est un téléphone, **When** je touche « Répondre sur WhatsApp », **Then** WhatsApp s'ouvre vers ce numéro avec une formule d'accueil dans la langue du message ; sur mobile, « Appeler » est aussi proposé.
4. **Given** un message dont le contact est une adresse e-mail, **When** je touche « Répondre par e-mail », **Then** mon application e-mail s'ouvre avec le destinataire et une formule d'accueil dans la langue du message.
5. **Given** un message ouvert, **When** je touche « Marquer comme traité », **Then** il passe en « Traité » ; le bouton devient « Traité · annuler » et je peux revenir en arrière.
6. **Given** un message ouvert, **When** j'écris une note interne et que je l'enregistre, **Then** elle est conservée et visible seulement par l'équipe (jamais sur le site ni dans la copie e-mail).
7. **Given** le détail d'un message sur desktop, **Then** la liste reste visible à gauche et le message sélectionné est mis en évidence ; sur mobile, un bouton de retour ramène à la liste.

---

### User Story 3 - Recevoir une copie par e-mail (Priority: P1)

Le bureau reçoit chaque message dans sa boîte e-mail, même quand personne n'ouvre le backoffice.

**Why this priority**: l'équipe lit son e-mail et WhatsApp plus souvent que le backoffice.

**Independent Test**: envoyer un message ; une copie arrive à l'adresse des paramètres en moins de 2 minutes, avec un lien vers le message dans le backoffice.

**Acceptance Scenarios**:

1. **Given** un message enregistré, **Then** une copie est envoyée à l'adresse définie dans les paramètres, avec le nom, le profil, le contact, le texte, la langue du site et un lien vers le message dans le backoffice.
2. **Given** un message dont le contact est un téléphone, **Then** la copie contient un lien « Répondre sur WhatsApp » prérempli : un éditeur répond en 2 gestes depuis l'e-mail.
3. **Given** un échec d'envoi de la copie, **Then** le message est quand même enregistré ; le système réessaie automatiquement 3 fois, puis le message est signalé dans le backoffice comme « copie e-mail non envoyée ».
4. **Given** l'adresse de réception non renseignée dans les paramètres, **Then** le message est enregistré, aucune copie n'est tentée, et le backoffice affiche un avertissement visible sur l'écran « Messages ».

---

### User Story 4 - Filtrer, rechercher et exporter (Priority: P2)

L'équipe retrouve un message et un administrateur exporte les messages pour les archiver ou les analyser.

**Why this priority**: utile dès qu'il y a plus d'une dizaine de messages ; n'empêche pas de répondre.

**Independent Test**: filtrer « Non lus » puis « Traités » ; la liste se restreint. Un administrateur télécharge un CSV qui s'ouvre correctement dans Excel, avec les accents et l'arabe.

**Acceptance Scenarios**:

1. **Given** la liste, **When** je choisis « Non lus » ou « Traités », **Then** elle se restreint ; « Tous » la rétablit ; les effectifs sont affichés dans les filtres.
2. **Given** un mot saisi dans la recherche, **Then** la liste ne garde que les messages dont le nom ou le texte le contient (sans tenir compte des majuscules ni des accents).
3. **Given** un administrateur, **When** il touche « Export CSV », **Then** il télécharge les messages correspondant au filtre en cours (UTF-8 avec BOM, séparateur compatible Excel), sans la note interne ; l'export est inscrit au journal d'activité.
4. **Given** un éditeur, **Then** le bouton « Export CSV » n'est pas proposé.
5. **Given** une liste longue, **Then** elle est paginée.

---

### User Story 5 - Supprimer un message et purger automatiquement (Priority: P2)

Les données personnelles ne sont pas gardées au-delà du nécessaire.

**Why this priority**: obligation de minimisation des données (constitution, principe VII) ; sans effet sur le parcours principal.

**Independent Test**: un administrateur supprime un message après confirmation ; il disparaît de la liste et de l'export. Un message traité depuis plus de 12 mois est supprimé automatiquement.

**Acceptance Scenarios**:

1. **Given** un administrateur, **When** il touche « Supprimer » puis confirme, **Then** le message disparaît définitivement ; sans confirmation, rien n'est supprimé.
2. **Given** un éditeur, **Then** le bouton « Supprimer » n'est pas proposé et la requête correspondante est refusée.
3. **Given** un message traité depuis plus de 12 mois, **Then** il est supprimé automatiquement ; un message non traité, ou traité depuis moins de 12 mois, est conservé ; un message dont le traitement est annulé repart de zéro.
4. **Given** une suppression (manuelle ou automatique), **Then** elle est inscrite au journal d'activité sans le contenu du message.

---

### Edge Cases

- **Spam** : un champ piège invisible (laissé vide par un humain, non annoncé aux lecteurs d'écran, non atteignable au clavier) et 3 envois au plus par adresse IP et par heure ; au-delà ou si le champ piège est rempli, refus silencieux côté visiteur (écran « Merci ») et journal côté serveur, sans contenu.
- **Contact ni e-mail ni téléphone** : refusé, avec une erreur sous le champ. Un téléphone est accepté avec un indicatif international ou un numéro mauritanien à 8 chiffres, avec ou sans espaces ; il est enregistré sous une forme normalisée.
- **Message de plus de 2 000 caractères** : refusé, avec un compteur de caractères visible pendant la saisie ; moins de 10 caractères refusé aussi ; nom de moins de 2 ou plus de 80 caractères refusé.
- **Espaces seuls** : un champ qui ne contient que des espaces est considéré comme vide.
- **Caractères de contrôle ou d'inversion du sens d'écriture** dans un champ : refusés (même règle que SPEC 008 FR-017).
- **Double envoi** (double clic, bouton « Envoi… », rechargement après envoi) : un seul message est enregistré. Côté serveur, un message de même contact et de même texte reçu dans les 10 minutes qui suivent un message identique est traité comme un doublon : le visiteur voit « Merci », rien n'est enregistré ni envoyé.
- **Échec de la copie e-mail** : le message est quand même enregistré ; trois nouveaux essais automatiques ; l'échec définitif est visible dans le backoffice.
- **JavaScript désactivé** : le formulaire reste lisible et son envoi fonctionne par une soumission classique, avec le même écran « Merci » ou les mêmes erreurs. Les compteurs et l'état « Envoi… » sont des améliorations.
- **API indisponible à l'envoi** : le texte saisi est conservé ; le message d'échec propose WhatsApp.
- **Contenu du message** : toujours affiché comme texte brut dans le backoffice, la copie e-mail et le CSV ; un début de cellule CSV `=`, `+`, `-` ou `@` est neutralisé contre l'injection de formules.
- **Suppression** : administrateur seulement, après confirmation.
- **Note modifiée par deux personnes** : la dernière écriture gagne ; l'auteur et l'heure de la dernière modification de la note sont affichés.
- **Message en cours de lecture supprimé ailleurs** : le détail indique que le message n'existe plus et ramène à la liste.
- **Aucun message** : la liste affiche un état vide explicite, sans invention.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le formulaire public DOIT comporter, tous obligatoires : nom complet (2 à 80 caractères), e-mail ou téléphone (un seul champ « Contact »), « Vous êtes » parmi *Parent ou élève, Futur bénévole, Donateur, ONG ou bailleur de fonds, Entreprise, Institution publique*, message (10 à 2 000 caractères). Le système DOIT en déduire le type de contact (e-mail ou téléphone) et refuser tout autre format.
- **FR-002**: Le système DOIT enregistrer pour chaque message la langue du site d'où il est envoyé (FR ou AR) et la date et l'heure de réception.
- **FR-003**: Le système DOIT envoyer une copie e-mail de chaque message à l'adresse des paramètres (SPEC 002), avec un lien vers le message dans le backoffice et, si le contact est un téléphone, un lien de réponse WhatsApp. L'envoi NE DOIT PAS retarder ni empêcher l'enregistrement ; en cas d'échec, trois nouveaux essais automatiques ont lieu, puis l'échec est visible dans le backoffice.
- **FR-004**: Les messages DOIVENT avoir les statuts Nouveau, Lu et Traité, ainsi qu'une note interne, visible seulement par l'équipe. Ouvrir un message le passe de Nouveau à Lu ; « Traité » est un choix explicite et réversible ; qui a traité et quand est enregistré.
- **FR-005**: Le système DOIT protéger le formulaire contre le spam sans CAPTCHA visible : champ piège invisible et au plus 3 envois par IP et par heure ; un refus est silencieux pour le visiteur et journalisé sans contenu du message.
- **FR-006**: Le système DOIT proposer aux administrateurs un export CSV des messages du filtre courant, en UTF-8 avec BOM, lisible dans Excel, sans la note interne, protégé contre l'injection de formules.
- **FR-007**: Le système DOIT supprimer automatiquement les messages traités depuis plus de 12 mois (durée de conservation prise par hypothèse, à confirmer par le bureau) ; les messages non traités ne sont jamais purgés automatiquement.
- **FR-008**: Le formulaire DOIT afficher une mention d'information sur l'usage des données, dans la langue de la page, sans lien vers une page inexistante.
- **FR-009**: Le backoffice DOIT afficher, dans l'onglet « Messages », un compteur de messages « Nouveau » ; la liste DOIT être triée du plus récent au plus ancien, filtrable (Tous, Non lus, Traités), paginée et interrogeable par nom et texte.
- **FR-010**: « Répondre » DOIT ouvrir WhatsApp (contact téléphone) ou l'application e-mail (contact e-mail), avec une formule d'accueil dans la langue du message ; le numéro WhatsApp est normalisé en format international.
- **FR-011**: La suppression d'un message DOIT être réservée aux administrateurs et demander une confirmation ; chaque suppression, export et changement de statut DOIT être tracé (qui, quoi, quand), sans recopier le contenu du message dans le journal.
- **FR-012**: Toutes les routes d'administration des messages DOIVENT refuser un appel sans session (401) ; la suppression et l'export DOIVENT en plus refuser un éditeur (403) ; le trésorier n'a aucun accès aux messages.
- **FR-013**: Les écrans du formulaire et de la messagerie DOIVENT exister en version mobile et desktop, sans défilement horizontal de 360 à 1920 px, avec des erreurs à côté des champs, un focus géré, des cibles tactiles d'au moins 44 × 44 px et un contraste conforme à WCAG 2.2 AA.
- **FR-014**: Tout texte du formulaire public DOIT exister en français et en arabe dans les dictionnaires du site, sans libellé codé en dur ; les textes de la copie e-mail et des formules d'accueil sont en français (équipe francophone), ceux des formules d'accueil de réponse suivent la langue du message.
- **FR-015**: Les données personnelles DOIVENT être minimisées : aucune donnée de visiteur n'est collectée hors des champs du formulaire et de l'adresse IP utilisée pour la limitation de débit (non stockée avec le message, non journalisée avec son contenu) ; aucun cookie n'est déposé par le formulaire.
- **FR-016**: Le formulaire DOIT fonctionner sans JavaScript (envoi classique) ; avec JavaScript, il ajoute le compteur de caractères, l'état « Envoi… » et la conservation du texte en cas d'échec.
- **FR-017**: Le backoffice DOIT signaler visiblement, sur l'écran « Messages », l'adresse de réception non renseignée et les messages dont la copie e-mail n'a pas pu être envoyée.

### Key Entities *(include if feature involves data)*

- **Message**: nom complet, contact, type de contact (e-mail ou téléphone), profil (parmi six), texte, langue du site (FR ou AR), statut (Nouveau, Lu, Traité), note interne, reçu le, lu le, traité par et le, état de la copie e-mail (envoyée ou non, nombre d'essais, dernier essai).
- **Profil**: valeur fermée de six éléments ; libellés FR / AR du site et libellé court du backoffice.
- **Compteur de messages non lus**: nombre de messages « Nouveau », exposé au backoffice (onglet « Messages ») et réutilisé par le tableau de bord (SPEC 011).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % des messages valides envoyés depuis le site, en français comme en arabe, en mobile comme en desktop, sont présents dans le backoffice (parcours E2E).
- **SC-002**: La copie e-mail arrive en moins de 2 minutes dans 95 % des cas.
- **SC-003**: Un éditeur répond à un message sur WhatsApp en 2 gestes depuis la notification e-mail.
- **SC-004**: Un visiteur remplit et envoie le formulaire en moins de 2 minutes au téléphone, et dans 100 % des cas d'erreur de saisie il voit quel champ corriger sans quitter la page.
- **SC-005**: Le formulaire n'ajoute ni cookie ni requête vers un domaine tiers ; 0 erreur d'accessibilité automatisée sur les deux langues et les deux formats.
- **SC-006**: 0 message de spam enregistré dans les tests : le champ piège rempli et le quatrième envoi de l'heure ne créent rien, et le visiteur voit pourtant un écran de remerciement.
- **SC-007**: Un administrateur exporte le CSV et l'ouvre dans Excel avec les accents et l'arabe intacts, sans manipulation.
- **SC-008**: Aucun message traité depuis plus de 12 mois ne subsiste après la purge quotidienne ; aucun message non traité n'est purgé.

## Assumptions

- Les SPEC 001 (authentification, rôles), 002 (paramètres, dont l'adresse de réception, le téléphone principal) et 008 (section « Contact » qui réserve l'emplacement du formulaire) sont livrées ; la coque du backoffice (SPEC 016) fournit déjà l'entrée « Messages ».
- Le compteur de non-lus est exposé pour le backoffice ; le tableau de bord (SPEC 011) le réutilisera sans le redéfinir.
- La durée de conservation (12 mois après traitement) et le délai de réponse annoncé (`[DÉLAI À CONFIRMER]`) sont des hypothèses à confirmer par le bureau (question ouverte n° 12 de la spec fonctionnelle) ; aucun délai n'est inventé.
- Les noms d'exemple de la maquette (Mariem S., Aïcha K., `[Nom de l'ONG]`, etc.) et l'adresse `clubjd2025@gmail.com` sont des données d'illustration : l'adresse affichée dans le backoffice est celle des paramètres.
- La note interne est un seul texte par message, modifiable (pas de fil de discussion) ; le club n'envoie pas de réponse depuis le backoffice (la réponse passe par WhatsApp ou par l'application e-mail de l'éditeur).
- Pas de pièce jointe, pas de réponse automatique au visiteur, pas de notification push en V1.
- Les messages de test envoyés avant la mise en ligne peuvent être supprimés par un administrateur ; aucun mécanisme dédié.
