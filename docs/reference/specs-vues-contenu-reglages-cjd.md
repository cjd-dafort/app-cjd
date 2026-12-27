# Specs des vues du backoffice (1/2) — Contenu, échanges et réglages

Version 2.2 — 27 décembre 2026. Une spec par vue, conforme à la maquette « Landing page C.J.D. » du 27 décembre 2026 (éléments disparus remis sur ordinateur).

Comment lire ces specs :

- **La maquette fait foi.** Un texte entre « » est copié mot pour mot de l'écran. `{…}` remplace une valeur qui change.
- **Téléphone** et **Ordinateur** décrivent chaque écran tel qu'il est dessiné, de haut en bas.
- **Différences** : ce qui n'est pas identique entre les deux écrans, et ce qui est retenu.
- **Non dessiné** : règle utile, mais sans écran dans la maquette. À dessiner ou à abandonner avant de coder.
- Les noms et montants des maquettes sont des exemples.

Les parties communes ne sont pas répétées : listes sur ordinateur (**SPEC 011.2**), saisie, confirmation et annulation (**SPEC 011.3**), recadrage (**SPEC 003.1**).

### SPEC 001.1 — Vue « Mot de passe oublié »

**Spec parente** SPEC 001 (US2) · **Branche** `001.1-mot-de-passe-oublie` · **Priorité** P1 · **Dépend de** 001.5 · **Accès** public

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-MotDePasse | BO-PC-MotDePasse |

#### Contenu de la vue

Même contenu sur les deux écrans, sous le titre « C.J.D. · Backoffice », en trois étapes.

1. « Mot de passe oublié » : « Saisissez votre e-mail. Vous recevrez un lien qui vous connecte et vous amène au choix d'un nouveau mot de passe. » Champ « E-mail », bouton « Recevoir le lien », lien « Retour à la connexion ».
2. « Vérifiez votre boîte e-mail » : « Si un compte existe pour cette adresse, un lien valable 15 minutes vient d'être envoyé. Pensez aux courriers indésirables. » Bouton « J'ai ouvert le lien », rappel « Au plus 3 demandes par 15 minutes. »
3. « Nouveau mot de passe » : « Vous êtes connecté. Choisissez un mot de passe d'au moins 10 caractères. » Champs « Nouveau mot de passe » et « Confirmer », solidité (« 12 caractères · solide »), rappel « Vos autres sessions seront fermées. », bouton « Enregistrer et continuer ». Sur ordinateur, même panneau de gauche que la SPEC 001.5 ; « Saisissez une adresse e-mail valide. », « {n} caractères · trop court » ou « · solide », « Les deux saisies ne sont pas identiques. » ; le bouton reste grisé tant que ce n’est pas bon.

#### User Scenarios & Testing

*Test indépendant* : demander un lien, l'ouvrir, choisir un mot de passe, arriver au tableau de bord.

1. **Quand** je clique « Recevoir le lien », **alors** l'étape 2 s'affiche, que l'adresse ait un compte ou non.
2. **Quand** j'ouvre le lien reçu dans les 15 minutes, **alors** je suis connecté et l'étape 3 s'affiche.
3. **Quand** je clique « Enregistrer et continuer », **alors** mes autres sessions se ferment et j'arrive au tableau de bord.

#### Requirements

- **FR-001** : Le message de l'étape 2 NE DOIT PAS révéler si le compte existe.
- **FR-002** : Le mot de passe DOIT faire au moins 10 caractères et être saisi deux fois à l'identique.
- **FR-003** : Au-delà de 3 demandes en 15 minutes, le même écran s'affiche sans nouvel envoi.

#### Non dessiné

- Lien expiré ou déjà utilisé ; au téléphone, mots de passe différents ou trop courts.

#### Contexte technique (pour /speckit.plan)

- `POST /api/auth/lien` (`but=reinitialisation`), `PUT /api/auth/moi/mot-de-passe` ; routes `/admin/mot-de-passe-oublie`, `/admin/nouveau-mot-de-passe`.

### SPEC 001.2 — Vue « Mon compte »

**Spec parente** SPEC 001 (US4) · **Branche** `001.2-mon-compte` · **Priorité** P2 · **Dépend de** 001.5 · **Accès** tous les rôles

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Compte` (depuis « Plus ») | `BO-PC-Compte` (menu « Réglages ») |

#### Contenu de la vue

**Commun aux deux écrans**

- Identité : initiales, nom, rôle, champ « Nom affiché ». « E-mail » en lecture seule, avec « Pour changer d'adresse, demandez à un autre administrateur. »
- « Mot de passe » : « Vous vous connectez par lien e-mail. Un mot de passe est facultatif. » Champs « Nouveau mot de passe » et « Confirmer », bouton « Définir le mot de passe ».
- « Sessions ouvertes · {n} » : une ligne par appareil (« Téléphone · Android · Chrome », « Cette session · Nouakchott »). Pastille « Active » sur la session en cours, bouton « Fermer » sur les autres, bouton « Fermer les autres ». Rappel « Une session expire après 30 jours sans activité. »
- Bouton « Se déconnecter ».

**Téléphone** : « Au moins 10 caractères. » sous le champ et « Vos autres sessions seront fermées. » sous le bouton.

**Ordinateur** : bouton « Enregistrer » à côté du nom ; deux règles cochées en direct, « Au moins 10 caractères » et « Les deux saisies sont identiques » ; « Se déconnecter » dans l'en-tête.

#### Messages

« Nom enregistré », « Mot de passe défini, autres sessions fermées », « Session fermée », « Autres sessions fermées », « Vous êtes déconnecté ».

#### User Scenarios & Testing

*Test indépendant* : définir un mot de passe, fermer une session, se déconnecter.

1. **Quand** je change mon nom, **alors** « Enregistrer » devient actif ; il reste grisé si le nom est vide ou inchangé.
2. **Étant donné** une des deux règles non remplie, **alors** « Définir le mot de passe » est grisé.
3. **Quand** je définis le mot de passe, **alors** les champs se vident et les autres sessions quittent la liste.
4. **Quand** je ferme une session, **alors** elle quitte la liste et le nombre baisse.
5. **Étant donné** une seule session, **alors** « Fermer les autres » est grisé.

#### Différences

- Le bouton pour enregistrer le nom manque au téléphone : à ajouter.

#### Requirements

- **FR-001** : La session en cours NE DOIT PAS avoir de bouton « Fermer ».
- **FR-002** : L'e-mail et le rôle NE DOIVENT PAS être modifiables ici.

#### Contexte technique (pour /speckit.plan)

- `GET|PATCH /api/auth/moi`, `GET|DELETE /api/auth/moi/sessions`, `PUT /api/auth/moi/mot-de-passe` ; route `/admin/compte`.

### SPEC 001.3 — Vue « Utilisateurs : comptes »

**Spec parente** SPEC 001 (US3) · **Branche** `001.3-comptes-utilisateurs` · **Priorité** P1 · **Dépend de** 001, 011.2, 011.3 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Utilisateurs` (onglet « Comptes ({n}) ») | BO-PC-Utilisateurs |

#### Contenu de la vue

**Ordinateur**

- En-tête « Utilisateurs et rôles », « Comptes du backoffice · réservé aux administrateurs », bouton « Inviter un membre ». Rubriques « Comptes » et « Rôles et permissions ».
- Onglets « Tous », « Administrateurs », « Éditeurs », « Trésoriers ». Filtre « Statut » : « Actif », « Invitation envoyée », « Désactivé ».
- Colonnes : « Personne » (« (vous) » après son propre nom), « Rôle », « Statut », « Connexion », « Dernière activité ».
- Sélection : « Fermer les sessions ».
- Fiche : e-mail, statut, « Connexion », « Dernière activité » ; choix du « Rôle » parmi trois cartes ; « Renvoyer l'invitation », « Fermer ses sessions », « Désactiver » ou « Réactiver » ; en bas « Fermer » et « Enregistrer le rôle ». Sous les rôles : « Le changement prend effet à la prochaine action de la personne. »

Texte des rôles :

| Rôle | Texte affiché |
|---|---|
| Administrateur | « Tout le backoffice : paramètres, comptes, suppression, validation des dépenses. » |
| Éditeur | « Contenu du site (actions, actualités, bureau, partenaires) et messages. » |
| Trésorier | « Caisse, cotisations, cartes et rapports. Ne valide pas ses propres dépenses. » |

- Panneau « Inviter un membre » : « Nom », « E-mail », rôle (« Éditeur », « Trésorier » ou « Administrateur »), « Le lien d'invitation est valable 7 jours. Il n'y a pas d'inscription libre. », bouton « Envoyer ».

**Téléphone**

- Filtres « Tous », « Administrateurs », « Éditeurs », « Trésoriers », « Invitations » ; une carte par compte ; « {n} administrateur actif · il doit toujours en rester au moins un. » ; bouton « Inviter un membre ».
- Toucher un compte ouvre « Gérer le compte » : « Rôle », « Enregistrer le rôle », puis « Accès » avec « Renvoyer l'invitation », « Fermer toutes ses sessions », « Désactiver le compte » ou « Réactiver le compte ».
- Invitation : mêmes champs, « Pas d'inscription libre : un compte se crée uniquement par invitation d'un administrateur. », bouton « Envoyer l'invitation ».

#### Messages

- Ordinateur : « Rôle enregistré : {rôle} », « Compte désactivé », « Compte réactivé », « Invitation envoyée, valable 7 jours », « Invitation renvoyée », « Toutes ses sessions sont fermées ».
- Téléphone : « Rôle enregistré. Le changement prend effet à la prochaine action de la personne. », « Compte désactivé : ses sessions ouvertes sont fermées. », « Compte réactivé. », « Invitation renvoyée (valable 7 jours). », « Toutes les sessions de ce compte ont été fermées. »

#### User Scenarios & Testing

*Test indépendant* : inviter un éditeur, changer son rôle, le désactiver, le réactiver.

1. **Quand** je choisis un autre rôle, **alors** « Enregistrer le rôle » devient actif.
2. **Quand** je clique « Désactiver » sur ordinateur, **alors** la fiche demande « Désactiver le compte de {nom} ? » avec « Ses sessions sont fermées tout de suite et la connexion est bloquée. Son historique est conservé. », puis « Retour » ou « Désactiver le compte ».
3. **Étant donné** le seul administrateur actif, **alors** les autres rôles sont grisés, la désactivation est absente et la fiche dit « Seul administrateur actif : nommez-en un autre avant de changer ce rôle ou de désactiver ce compte. » ; au téléphone : « C'est le seul administrateur actif : il doit en rester au moins un. Nommez un autre administrateur avant de changer ce rôle ou de désactiver ce compte. »
4. **Étant donné** une invitation en attente, **alors** « Renvoyer l'invitation » est proposé.

#### Différences

- La confirmation avant de désactiver manque au téléphone : à ajouter.
- Le filtre « Invitations » du téléphone correspond au filtre « Statut » de l'ordinateur.

#### Non dessiné

- E-mail invalide ou déjà utilisé lors d'une invitation.

#### Requirements

- **FR-001** : Il DOIT toujours rester un administrateur actif.
- **FR-002** : Invitation, rôle, désactivation et fermeture de sessions DOIVENT être inscrits au journal.

#### Contexte technique (pour /speckit.plan)

- `GET|POST /api/admin/utilisateurs`, `PATCH …/{id}`, `POST …/{id}/invitation`, `DELETE …/{id}/sessions` ; route `/admin/utilisateurs`.

### SPEC 001.4 — Vue « Rôles et permissions »

**Spec parente** SPEC 001 (FR-005) · **Branche** `001.4-roles-permissions` · **Priorité** P2 · **Dépend de** 001.3 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Utilisateurs` (onglet « Rôles et permissions ») | BO-PC-Utilisateurs-Roles |

#### Contenu de la vue

**Ordinateur** : mention « Rôles fixes en V1 » ; onglets « Toutes », « Éditeur », « Trésorier » ; recherche ; colonnes « Permission », « Administrateur », « Éditeur », « Trésorier ». Aucune fiche.

**Téléphone** : « Rôles fixes en V1 : on choisit le rôle d'une personne, pas ses permissions une à une. » ; colonnes « Admin », « Éditeur », « Trésorier ».

Chaque case est lue « Autorisé » ou « Non autorisé ».

| Permission | Administrateur | Éditeur | Trésorier |
|---|---|---|---|
| « Contenu du site (accroche, constat, actions, actualités, bureau) » | oui | oui | non |
| « Supprimer un contenu » | oui | non | non |
| « Messages du formulaire » | oui | oui | non |
| « Caisse : saisir recettes et dépenses » | oui | non | oui |
| « Caisse : valider une dépense » | oui | non | non |
| « Cotisations et cartes de membre » | oui | non | oui |
| « Révoquer une carte de membre » | oui | non | non |
| « Rapports et exports financiers » | oui | non | oui |
| « Paramètres du site » | oui | non | non |
| « Utilisateurs et rôles » | oui | non | non |
| « Journal d'activité complet » | oui | non | non |

#### User Scenarios & Testing

*Test indépendant* : pour chaque case « Non autorisé », l'API répond 403 au rôle concerné.

1. **Quand** j'ouvre la vue, **alors** je vois qui peut faire quoi, sans pouvoir le modifier.
2. **Quand** je clique sur l'onglet « Trésorier », **alors** seules ses permissions restent.

#### Requirements

- **FR-001** : La matrice DOIT venir de la même source que le contrôle d'accès de l'API.
- **FR-002** : Un menu interdit à un rôle NE DOIT PAS apparaître dans sa navigation.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/roles` ; route `/admin/utilisateurs/roles` ; test paramétré sur la matrice.

### SPEC 001.5 — Vue « Connexion »

**Spec parente** SPEC 001 (US1, US2) · **Branche** `001.5-connexion` · **Priorité** P1 · **Dépend de** 001 · **Accès** public

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Connexion | BO-PC-Connexion |

#### Contenu de la vue

**Commun** : logo ; titre « Connexion » ; champ « Adresse e-mail » (exemple « [](mailto:prenom@exemple.com) ») ; bouton « Recevoir un lien de connexion » ; « ou » ; bouton de bascule.

**Mode mot de passe** : champ « Mot de passe », lien « Mot de passe oublié ? », bouton « Se connecter », bascule « Recevoir un lien par e-mail ».

**Lien envoyé** : « Vérifiez votre boîte e-mail », puis le texte et « Utiliser une autre adresse ».

**Téléphone** : « Backoffice du C.J.D », « Accès réservé aux membres du bureau. » ; bascule « Utiliser un mot de passe » ; texte d'envoi « Si l'adresse correspond à un compte, un lien de connexion vient d'être envoyé. Il est valable 15 minutes. »

**Ordinateur** : panneau « Le site du club, entre les mains du bureau. » avec « Mettez à jour les actions, les résultats et les actualités en français et en arabe, depuis votre téléphone ou votre ordinateur. » ; à droite « Utilisez l'adresse e-mail enregistrée par l'administrateur. » ; bascule « Se connecter avec un mot de passe » ; aide « Pas de mot de passe à retenir : vous recevez un lien de connexion par e-mail. » ; le texte d'envoi ajoute « Il est valable 15 minutes et ne fonctionne qu'une fois. » ; sans adresse valide, « Saisissez une adresse e-mail valide. »

#### User Scenarios & Testing

*Test indépendant* : se connecter par lien, puis par mot de passe.

1. **Quand** je demande un lien, **alors** « Vérifiez votre boîte e-mail » s'affiche, que le compte existe ou non.
2. **Quand** je clique « Utiliser une autre adresse », **alors** je reviens au formulaire.
3. **Quand** j'ouvre le lien, **alors** j'arrive au tableau de bord.

#### Non dessiné

- Mot de passe faux ; connexion bloquée après 5 échecs ; lien expiré.

#### Requirements

- **FR-001** : Le lien DOIT être à usage unique et valable 15 minutes.
- **FR-002** : Les champs DOIVENT accepter le remplissage automatique du navigateur.

#### Contexte technique (pour /speckit.plan)

- `POST /api/auth/lien`, `GET /api/auth/lien/{jeton}`, `POST /api/auth/connexion` ; route `/admin/connexion`.

### SPEC 002.1 — Vue « Paramètres du site »

**Spec parente** SPEC 002 · **Branche** `002.1-parametres` · **Priorité** P1 · **Dépend de** 002, 011.3 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Parametres | BO-PC-Parametres |

#### Contenu de la vue

**Ordinateur** : en-tête avec « {n} champs à compléter », « Annuler », « Enregistrer ». Quatre groupes visibles ensemble :

| Groupe | Champs |
|---|---|
| « Dons par mobile » | « Numéro Bankily », « Numéro Masrvi » (exemple « ex. 22 22 22 22 »), « Nom du bénéficiaire » avec « Tel qu'il apparaît dans l'application de paiement. » |
| « Contact » | « Téléphone principal, aussi WhatsApp », « Second téléphone », « E-mail public », « Siège », « المقر » |
| « Association » | « Nom », « الاسم », « Récépissé », « Date de création », logo et « Remplacer le logo » |
| « Réseaux et notifications » | « Page Facebook », « Page LinkedIn », « Chaîne YouTube (facultatif) », « Recevoir les messages du formulaire sur » |

Aides sous un champ vide : « Vide : affiche [NUMÉRO BANKILY] », « Vide : affiche [NUMÉRO MASRVI] », « Vide : l'icône n'apparaît pas sur le site. »

**Téléphone** : « Dons par mobile » (pastille « À compléter ») ; « Contact » avec « Téléphone principal (WhatsApp) », « Second téléphone », « E-mail public », « Recevoir les messages du formulaire sur » ; « Réseaux sociaux » avec « Facebook », « LinkedIn », « YouTube » ; « Association » avec « Récépissé », « Siège », « المقر » ; lien « Utilisateurs et rôles » (« Comptes du backoffice et leurs rôles ») ; bouton « Enregistrer ». Aides : « Vide : le site affiche « [NUMÉRO BANKILY] ». » et « Vide : le site affiche « [NUMÉRO MASRVI] ». »

#### Messages

« Paramètres enregistrés et visibles sur le site ». Raisons du bouton grisé : « Aucune modification », « E-mail à corriger ». Sous le groupe : « Une adresse e-mail n'est pas valide. »

#### User Scenarios & Testing

*Test indépendant* : saisir le numéro Bankily, enregistrer, le voir sur le site.

1. **Quand** je modifie un champ, **alors** « Non enregistré » s'affiche et « Enregistrer » devient actif.
2. **Quand** je remplis un des deux numéros, **alors** « 2 champs à compléter » devient « 1 champ à compléter », puis disparaît.
3. **Étant donné** un des deux e-mails invalide, **alors** « Enregistrer » est grisé avec « E-mail à corriger ».
4. **Quand** je clique « Annuler », **alors** les valeurs enregistrées reviennent et « Modifications annulées » s'affiche.

#### Différences

- Manquent au téléphone : « Nom », « الاسم », « Date de création », le logo et « Annuler ». À ajouter.

#### Non dessiné

- Numéro de téléphone invalide (8 chiffres attendus, SPEC 002) ; modification au même moment par deux administrateurs.

#### Requirements

- **FR-001** : Un seul bouton DOIT enregistrer tous les groupes.
- **FR-002** : Le nombre à compléter DOIT compter les numéros Bankily et Masrvi vides, et être le même dans « Plus » et sur le tableau de bord.

#### Contexte technique (pour /speckit.plan)

- `GET|PUT /api/admin/parametres` avec verrou optimiste ; route `/admin/parametres`.

### SPEC 004.2 — Vue « Page d'accueil »

**Spec parente** SPEC 004 · **Branche** `004.2-editer-accueil` · **Priorité** P1 · **Dépend de** 004, 011.3 · **Accès** administrateur, éditeur (matrice de la SPEC 001.4)

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Page | BO-PC-Page |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Contenu et réglages du site · modifiée le 27 sept. », état « Publié » ou « Non enregistré », puis « Aperçu », « Annuler », « Enregistrer », « Publier ».
- Langues « Français » et « العربية », avec « FR complet » et « AR complet ».
- Champs en français : « Titre » ; « Mot mis en valeur, en or » avec « Doit apparaître tel quel dans le titre. » ; « Description de l'image » avec « Lue par les lecteurs d'écran. » ; « Texte d'introduction » et son compteur sur 220 ; « Bouton principal » ; « Bouton secondaire ».
- Champs en arabe : « العنوان », « الكلمة المميّزة », « وصف الصورة », « النص التمهيدي », « الزر الرئيسي », « الزر الثانوي ».
- À droite : « Aperçu en direct » du haut de la page, avec « Recadrer » et « Remplacer la photo ».

**Téléphone** : état « Publié » ; langues ; « Photo principale » avec « Changer la photo », « Recadrer » et « Commune aux deux langues. » ; « Titre », « Mot mis en valeur (en or) », « Texte d'introduction », « Bouton principal », « Bouton secondaire » (mêmes champs en arabe) ; en bas « Aperçu » et « Publier ».

#### Messages

- « Brouillon enregistré », « Page d'accueil publiée en français et en arabe », « Cadrage prêt : publiez la page pour le mettre en ligne ».
- Raisons du blocage : « Le mot en or manque dans le titre », « Texte d'introduction trop long », « Aucune modification ».
- Sous les champs : « Le mot mis en valeur ne se trouve pas dans le titre. Corrigez l'un des deux pour pouvoir publier. », « Le texte d'introduction dépasse 220 caractères. »

#### User Scenarios & Testing

*Test indépendant* : changer le titre, voir l'aperçu changer, publier, voir le site.

1. **Quand** je saisis, **alors** l'aperçu suit dans la langue choisie ; le mot en valeur y est en or.
2. **Quand** j'enregistre, **alors** le site ne change pas.
3. **Quand** je publie, **alors** le site change en français et en arabe.
4. **Étant donné** le mot en or absent du titre, ou plus de 220 caractères, dans la langue affichée, **alors** « Publier » est grisé avec la raison.
5. **Quand** je clique « Recadrer », **alors** la SPEC 004.3 s'ouvre et ma saisie est gardée.

#### Différences

- Manquent au téléphone : « Enregistrer », « Annuler », la description de l'image, le compteur et l'aperçu en direct. À ajouter.

#### Non dessiné

- Contrôle du mot en or et des 220 caractères dans l'autre langue que celle affichée : l'API DOIT vérifier les deux avant de publier.
- Version arabe incomplète.

#### Requirements

- **FR-001** : L'aperçu DOIT utiliser le composant du site public.
- **FR-002** : La photo DOIT être commune aux deux langues.

#### Contexte technique (pour /speckit.plan)

- `GET|PUT /api/admin/accroche`, `POST /api/admin/accroche/publier` ; route `/admin/page-accueil`.

### SPEC 004.3 — Vue « Recadrer la photo d'accueil »

**Spec parente** SPEC 004 (US3), SPEC 003.1 · **Branche** `004.3-recadrer-accueil` · **Priorité** P2 · **Dépend de** 003.1 · **Accès** comme la SPEC 004.2

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Recadrage | BO-PC-Page-Recadrage |

#### Contenu de la vue

**Ordinateur** : écran commun de la SPEC 003.1, au format 1,35:1. L'aperçu montre « Le haut de la page, largeur 1440 » et « La photo de plus près » ; en « Téléphone », « Le haut de la page, sur téléphone ».

**Téléphone** : choix « Page d'accueil » ou « Actualité » ; photo et « {format} · glissez l'image pour la placer » ; « Zoom · {n} % » ; quatre flèches ; « Centrer », « Réinitialiser » ; « Aperçu » ; « L'original est gardé : le recadrage peut être changé plus tard. » ; « Annuler », « Appliquer le recadrage ».

#### Messages

« Cadrage prêt : publiez la page pour le mettre en ligne ».

#### User Scenarios & Testing

*Test indépendant* : zoomer, déplacer, basculer en arabe, valider ; la page d'accueil reprend ce cadrage.

1. **Quand** je déplace ou zoome, **alors** les aperçus suivent.
2. **Quand** je valide, **alors** je reviens à l'édition ; le site change seulement après « Publier ».

#### Différences

- Le téléphone annonce « Bannière d'accueil · 16:9 », l'ordinateur utilise 1,35:1 (1,4:1 pour l'aperçu téléphone). Retenu : 1,35:1.
- Au téléphone, l'aperçu ne montre pas la vraie page du site : à aligner sur l'ordinateur.

#### Contexte technique (pour /speckit.plan)

- Composant `cjd-recadrage` ; route `/admin/page-accueil/recadrer`.

### SPEC 005.1 — Vue « Constat et résultats »

**Spec parente** SPEC 005 · **Branche** `005.1-editer-constat` · **Priorité** P1 · **Dépend de** 005, 011.3 · **Accès** administrateur, éditeur (matrice de la SPEC 001.4)

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Constat | BO-PC-Constat |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Annuler », « Enregistrer », « Publier ». Langues, et pastille « 1 chiffre à confirmer ».
- « Titre de la section ».
- « Chiffres de départ », « Affichés en très grand, 2 maximum » : « Valeur », « Libellé français » ou « Libellé arabe », « Retirer ce chiffre » ; « Ajouter un chiffre » tant qu'il y en a moins de 2.
- « Premiers résultats », « Dans l'ordre du site, 4 maximum » : poignée « Glisser pour déplacer », « Admis », « Sur », libellé, « Monter », « Descendre », « Retirer ce résultat » ; « Ajouter un résultat » tant qu'il y en a moins de 4.
- « Aperçu en direct » à droite.

**Téléphone** : pastille « 1 à confirmer » ; langues ; « Titre de la section » ; « Chiffres de départ » (« 2 maximum ») avec « Valeur » et « Libellé » ; « Premiers résultats » (« Maintenez pour réordonner ») avec « Admis », « Sur » ; « Nombre d'admis à confirmer avant publication. » ; « + Ajouter un résultat » ; « Aperçu », « Publier ».

#### Messages

« Brouillon enregistré », « Constat publié ». Raison du blocage : « Un chiffre reste à confirmer ». Sous la liste : « Un nombre d'admis reste à confirmer. La publication est bloquée jusque-là. »

#### User Scenarios & Testing

*Test indépendant* : remplacer `[57]` par un nombre, publier, le voir sur le site.

1. **Étant donné** un nombre d'admis vide ou entre crochets, **alors** son champ est orange, la pastille s'affiche et « Publier » est grisé ; « Enregistrer » reste possible.
2. **Quand** je le remplace par un nombre, **alors** la pastille disparaît et « Publier » se débloque.
3. **Quand** j'ajoute, déplace ou retire une ligne, **alors** l'aperçu suit.

#### Différences

- Manquent au téléphone : « Enregistrer », « Monter » et « Descendre », le retrait d'une ligne, l'aperçu en direct. À ajouter.

#### Non dessiné

- Nombre d'admis supérieur au total.

#### Requirements

- **FR-001** : Les nombres DOIVENT être communs aux deux langues ; seuls le titre et les libellés sont traduits.
- **FR-002** : L'ordre DOIT pouvoir changer sans glisser.

#### Contexte technique (pour /speckit.plan)

- `GET|PUT /api/admin/constat`, `POST /api/admin/constat/publier` ; route `/admin/constat`.

### SPEC 006.1 — Vue « Actions »

**Spec parente** SPEC 006 (US2, US4, US5) · **Branche** `006.1-liste-actions` · **Priorité** P1 · **Dépend de** 006, 011.2 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Actions | BO-PC-Actions |

#### Contenu de la vue

**Ordinateur**

- En-tête « Actions », « Ce que le club a fait, année par année », bouton « Nouvelle action ».
- Un onglet par année scolaire qui contient des actions, puis « Toutes ». Filtres « Statut » (« Publié », « Brouillon ») et « Version arabe » (« Complet », « À compléter »). Recherche « Titre ou lieu ». Rappel « L'action à la une reste en tête ». Une poignée « Glisser pour déplacer » devant chaque ligne, sauf l'action à la une, dans l’ordre du site.
- Colonnes : « Ordre », « Action » (photo, titre, pastille « À la une »), « Statut » (avec un point orange « Modifications non publiées » si besoin), « Version arabe », « Date » (masquée quand la fiche est ouverte).
- Sélection : « Repasser en brouillon ».
- Fiche : photo, lieu et date, statut, « À la une », « Modifié par {nom} · {date} », « Modifications non publiées » avec « Publier » si besoin, « La description en arabe est vide. » si besoin ; interrupteur « Mettre en avant » ; « Position sur le site », « Année » ; « Monter », « Descendre » ; « Historique », « Supprimer » ; en bas « Dépublier » ou « Publier », et « Modifier ».
- Texte sous « Mettre en avant » : « Grand format, en tête de {année}. » si elle est à la une ; « Remplacerait « {titre} ». » si une autre l'est ; sinon « Aucune action à la une cette année. »

**Téléphone** : titre « Actions », bouton « Nouvelle » ; années ; une carte par action avec statut et « AR incomplet » ; « Le site affiche les actions publiées de l'année choisie. Touchez une action pour la modifier. »

#### Messages

« Action publiée », « Action repassée en brouillon », « À la une de {année} », « Retirée de la une », « Ordre mis à jour sur le site », « Modifications publiées », « Action supprimée », « À compléter avant de publier : textes en français et photo ». Tous annulables 8 secondes, sauf le dernier.

#### User Scenarios & Testing

*Test indépendant* : mettre une action à la une, la dépublier ; le site suit.

1. **Quand** j'active « Mettre en avant », **alors** l'action passe en tête de son année et l'ancienne redevient une carte normale.
2. **Étant donné** l'action à la une, **alors** « Monter » et « Descendre » sont absents.
3. **Quand** je publie une action sans titre, sans description ou sans photo en français, **alors** l'éditeur s'ouvre avec le message.
4. **Quand** je clique « Supprimer », **alors** la fiche demande « Supprimer cette action ? » et prévient : « « {titre} » disparaît du site, en français et en arabe. Pour la retirer sans la perdre, repassez-la plutôt en brouillon. Réservé aux administrateurs, inscrit au journal. », puis « Retour » ou « Supprimer l'action ».
5. **Quand** je touche une carte au téléphone, **alors** l'éditeur s'ouvre (SPEC 006.3).
6. Quand je fais glisser une ligne sur ordinateur, ou que j’utilise les flèches haut et bas sur sa poignée, alors l’ordre du site change dans la même année et je peux annuler pendant 8 secondes.

#### Différences

- Au téléphone, « Mettre en avant », l'historique et la suppression sont dans l'éditeur. L'ordre et « Dépublier » n'y sont pas : à ajouter.

#### Requirements

- **FR-001** : Il DOIT y avoir au plus une action à la une par année.
- **FR-002** : « Supprimer » DOIT être réservé aux administrateurs.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/actions?annee=`, `PUT …/ordre`, `PUT …/{id}/a-la-une`, `POST …/{id}/publier`, `POST …/{id}/depublier`, `DELETE …/{id}` ; route `/admin/actions`.

### SPEC 006.2 — Vue « Historique d'une action »

**Spec parente** SPEC 006 · **Branche** `006.2-historique-action` · **Priorité** P2 · **Dépend de** 006.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Action-Historique | BO-PC-Action-Historique |

#### Contenu de la vue

- Versions de la plus récente à la plus ancienne : statut, changement, date, heure et auteur (« Photo recadrée · 2 résultats ajoutés », « 12 oct. 2026 à 18:02 · Fatoumata N'Diaye »).
- Repères : « Version de travail » et « Non publiée » ; « Publiée » et « En ligne » ; « Brouillon ».
- « Restaurer » sur chaque ancienne version au téléphone ; sur ordinateur, « Restaurer cette version » dans le détail de la version choisie.
- « « Restaurer » recopie une ancienne version dans la version de travail. Rien n'est publié avant « Publier ». »
- **Téléphone** : titre « Historique ». **Ordinateur** : « Historique de l'action », fil d'Ariane et bouton « Retour à l'édition » ; à gauche les versions, à droite le détail de la version choisie : changement, « Titre », « Titre en arabe », « Photo », « Résultats ».

#### User Scenarios & Testing

*Test indépendant* : restaurer une ancienne version ; le site ne change pas avant « Publier ».

1. **Quand** je clique « Restaurer », **alors** cette version est recopiée dans la version de travail. Sur ordinateur, « Restaurer la version du {date} ? » prévient d’abord : « Elle remplace la version de travail. Celle-ci reste dans l’historique, et le site ne change pas. », puis « Version restaurée dans la version de travail » s’affiche, annulable 8 secondes.
2. **Étant donné** la version de travail ou la version en ligne, **alors** « Restaurer » n'est pas proposé.

#### Non dessiné

- Au téléphone : confirmation avant de remplacer une version de travail non publiée ; message après la restauration.

#### Requirements

- **FR-001** : Chaque enregistrement et chaque publication DOIVENT créer une version.
- **FR-002** : Une restauration NE DOIT effacer aucune version.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/actions/{id}/versions`, `POST …/versions/{v}/restaurer` ; route `/admin/actions/:id/historique`.

### SPEC 006.3 — Vue « Modifier une action »

**Spec parente** SPEC 006 (US1, US3) · **Branche** `006.3-modifier-action` · **Priorité** P1 · **Dépend de** 006.1, 011.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Action | BO-PC-Action |

#### Contenu de la vue

**Ordinateur**

- Titre « Modifier l'action » ou « Nouvelle action ». En-tête : « Aperçu », « Fermer », bouton principal.
- Langues, avec « FR complet » ou « FR à compléter », « AR complet » ou « AR à compléter ».
- Français : « Titre », « Lieu », « Date affichée » (aide « ex. 4 juillet 2026, ou 2025-2026 »), « Description », « Mention courte (facultatif) », « Chiffres sur la carte (facultatif) » avec trois paires valeur et libellé.
- Arabe : « العنوان », « المكان والتاريخ », « الوصف », « ملاحظة قصيرة », « أرقام على البطاقة ».
- À droite : « Statut » (« Brouillon », « Publié »), « Année scolaire », « Photo et aperçu » avec « Recadrer » et « Remplacer », ou « Ajouter une photo » et « Aucune photo ». La carte du site suit la saisie.

**Téléphone**

- États « Publié » et « Modifications non publiées » ; « Plus d'options » ; photo avec « Recadrer », « Remplacer » et « Compressée automatiquement (≈ 180 Ko). Commune aux deux langues. »
- « Date », « Année », interrupteur « Mettre en avant » (« En premier dans son année · une seule par année »).
- Langues « Français » et « العربية · 3/4 » : « Titre », « Lieu », « Description », « Mention courte », puis « Résultats chiffrés » (« 3 maximum », « + Ajouter un résultat »).
- « Rendu sur le site » (« Mis à jour pendant la saisie, avant « Publier ». ») avec « Téléphone », « Ordinateur » et « Aperçu complet ».
- « Dernière modification », « Historique », « Supprimer l'action » ; en bas « Enregistrer » et « Publier ».

#### Bouton principal (ordinateur)

| Statut choisi | Action déjà en ligne | Bouton |
|---|---|---|
| « Brouillon » | oui ou non | « Enregistrer le brouillon » |
| « Publié » | non | « Publier » |
| « Publié » | oui | « Publier les modifications », avec « Enregistrer sans publier » à côté |

Raisons du blocage, dans cet ordre : « Titre manquant », « Français incomplet », « Photo manquante », « Aucune modification ». Un brouillon n'a besoin que du titre français.

#### Messages

« Brouillon enregistré », « Action publiée », « Modifications enregistrées, pas encore publiées ». Arabe incomplet : « La version arabe est incomplète : elle ne sera pas publiée. » (ordinateur) ; « Version arabe incomplète : la description arabe est vide, la carte arabe s'affichera sans description. » et « Compléter l'arabe » (téléphone).

#### User Scenarios & Testing

*Test indépendant* : créer une action, la compléter en français, la publier.

1. **Quand** je saisis, **alors** la carte change dans la langue affichée ; à la une, elle est en 16:9, sinon en 12:7.
2. **Quand** je clique « Fermer » avec des changements, **alors** « Des modifications ne sont pas enregistrées. » propose « Continuer » ou « Abandonner ».
3. **Quand** je ferme une nouvelle action sans l'enregistrer, **alors** elle n'est pas créée. « Enregistrer sans publier » garde l’ancienne version sur le site ; l’action porte « Modifications non publiées » jusqu’à « Publier ».
4. **Quand** je supprime au téléphone, **alors** « Supprimer cette action ? » dit : « « {titre} » disparaît du site, en français et en arabe. Ses photos restent dans la médiathèque. Pour la retirer sans la perdre, repassez-la plutôt en brouillon. », avec « Annuler » et « Supprimer ».
5. **Étant donné** une description arabe vide au téléphone, **alors** « Champ vide : la version arabe du site n'affichera pas de description. » s'affiche sous le champ.
6. **Étant donné** aucun chiffre au téléphone, **alors** « Aucun résultat chiffré pour cette action. La mention courte s'affiche à la place sur le site. » s'affiche.

#### Différences

- Arabe incomplet : l'ordinateur ne publie pas la version arabe, le téléphone la publie sans description. Retenu : l'ordinateur.
- Le lieu et la date arabes sont un seul champ sur ordinateur (« المكان والتاريخ »), le lieu seul au téléphone (« المكان »). Retenu : l'ordinateur.
- La date est un texte libre sur ordinateur, une date au téléphone. Retenu : le texte libre.

#### Requirements

- **FR-001** : Une action DOIT porter 0 à 3 chiffres.
- **FR-002** : L'aperçu DOIT utiliser le composant du site public.

#### Contexte technique (pour /speckit.plan)

- `POST /api/admin/actions`, `GET|PUT /api/admin/actions/{id}`, `POST …/publier` ; route `/admin/actions/:id/modifier`.

### SPEC 006.4 — Vue « Recadrer la photo d'une action ou d'une actualité »

**Spec parente** SPEC 006, SPEC 010, SPEC 003.1 · **Branche** `006.4-recadrer-action` · **Priorité** P2 · **Dépend de** 003.1 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Action-Recadrage` (action), `BO-Mobile-Recadrage` (actualité) | BO-PC-Action-Recadrage |

#### Contenu de la vue

**Ordinateur** : écran commun de la SPEC 003.1. Aperçu d'une action : « À la une, en tête de l'année » (16:9, si elle est à la une) et « En carte, taille réelle » (12:7) ; en « Téléphone », « Sur téléphone, taille réelle ». Aperçu d'une actualité : « Dans la liste des actualités, taille réelle ».

**Téléphone** : « Recadrer la photo » et « Appliquer » ; photo d'origine et cadre ; « Zoom », quatre flèches, « Centrer » ; « Glissez le cadre du doigt, réglez le zoom avec le curseur. » ; « Bande visible sur téléphone : la carte mobile est un peu plus étroite en hauteur. » ; « Rendu sur le site, en direct » avec le grand format ou la carte, en « Téléphone » ou « Ordinateur » ; « « Appliquer » met à jour le brouillon. Le site change seulement après « Publier ». »

#### Messages

« Cadrage prêt : enregistrez pour le garder ».

#### User Scenarios & Testing

*Test indépendant* : cadrer une action à la une ; la carte et le grand format du site reprennent le cadrage.

1. **Quand** je déplace la photo, **alors** les aperçus suivent, avec les textes en cours de saisie.
2. **Quand** je valide, **alors** je reviens à l'éditeur ; le site change après publication.

#### Différences

- Le téléphone annonce « Image d'une actualité · 3:2 », l'ordinateur utilise 12:7. Retenu : 12:7.

#### Requirements

- **FR-001** : Le cadre DOIT être en 16:9 pour l'action à la une et en 12:7 sinon ; un seul cadrage est enregistré.

#### Contexte technique (pour /speckit.plan)

- Composant `cjd-recadrage` ; routes `/admin/actions/:id/recadrer`, `/admin/actualites/:id/recadrer`.

### SPEC 007.1 — Vue « Membre du bureau »

**Spec parente** SPEC 007 (US1) · **Branche** `007.1-membre-bureau` · **Priorité** P1 · **Dépend de** 007.3, 011.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Bureau-Membre | `BO-PC-Bureau-Membre` (fiche à droite de la liste) |

#### Contenu de la vue

**Ordinateur** : nom et « Position {n} sur le site » ou « Absent du site » ; portrait rond avec « Recadrer » et « Remplacer », ou initiales et « Ajouter une photo » ; « Nom », « Fonction en français », « Fonction en arabe », « Statut » (« Actif », « Ancien », avec « Années au bureau » pour un ancien) ; « Fiche membre liée (facultatif) », liste du registre, avec « Relie ce membre du bureau à sa fiche du registre (cotisations, carte). » ; « Monter », « Descendre » ; « Un membre « Ancien » disparaît du site et reste dans l'historique. » ; « Supprimer » ; en bas « Annuler » et « Enregistrer ».

**Ajout (ordinateur)** : titre « Nouveau membre », « Le nom est obligatoire. Sans photo, le site affiche les initiales. », bouton « Ajouter ».

**Téléphone** : « Modifier un membre » ; « Portrait (facultatif) » avec « Changer » et « Recadrer » ; « Nom », « Fonction », « الوظيفة », « Statut » avec « Affiché dans « Notre équipe » sur le site. » ou « Retiré du site, gardé dans « Anciens membres ». » ; « Fiche membre liée (facultatif) » avec « Relie ce membre du bureau à sa fiche du registre (cotisations, carte). » ; « Les changements sont publiés immédiatement sur le site, sans brouillon. » ; « Supprimer (administrateur) », « Annuler », « Enregistrer ».

#### Messages

« Ajouté et visible sur le site », « Enregistré et visible sur le site », « {nom} supprimé du site ».

#### User Scenarios & Testing

*Test indépendant* : ajouter un membre avec son nom seul ; le site affiche ses initiales.

1. **Quand** j'enregistre, **alors** le site change tout de suite, sans brouillon, et je peux annuler pendant 8 secondes.
2. **Quand** je choisis « Ancien », **alors** le membre quitte le site et passe dans l'onglet « Anciens ».
3. **Quand** je clique « Supprimer » sur ordinateur, **alors** la fiche prévient : « La personne et sa photo disparaissent du site et de l'historique. Pour garder l'historique, passez-la plutôt en « Ancien ». Réservé aux administrateurs, inscrit au journal. »
4. **Quand** je le fais au téléphone, **alors** « Supprimer ce membre ? » dit : « {nom} disparaît du site et de l'historique du bureau. Pour un départ normal, passez plutôt le membre en « Ancien ». », puis « Réservé aux administrateurs. L'action est inscrite au journal. »
5. **Étant donné** un nom vide ou aucun changement, **alors** le bouton est grisé.

#### Différences

- « Fiche membre liée » est une liste du registre sur ordinateur, un champ de texte au téléphone. Retenu : la liste.

#### Requirements

- **FR-001** : Seul le nom DOIT être obligatoire.
- **FR-002** : « Supprimer » DOIT être réservé aux administrateurs.

#### Contexte technique (pour /speckit.plan)

- `POST|PUT|DELETE /api/admin/bureau/{id}` ; route `/admin/bureau/membres/:id`.

### SPEC 007.2 — Vue « Partenaires »

**Spec parente** SPEC 007 (US2) · **Branche** `007.2-partenaires` · **Priorité** P1 · **Dépend de** 007, 011.2, 011.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Bureau` (onglet « Partenaires · {n} »), `BO-Mobile-Bureau-Partenaire` | BO-PC-Bureau-Partenaire |

#### Contenu de la vue

**Ordinateur**

- Même en-tête que la SPEC 007.3, avec le bouton « Ajouter un partenaire ». Onglet « Partenaires ».
- Colonnes : « Ordre » (avec la poignée « Glisser pour déplacer »), « Logo », « Partenaire », « Site web » (« Pas de lien » si vide), « Sur le site » (« Visible », « Masqué »). Sélection : « Exporter la sélection ».
- Fiche : « Position {n} sur le site » ou « Masqué du site » ; logo avec « Remplacer » ou « Ajouter un logo » ; « Nom » ; « Site web (facultatif) » ; interrupteur « Visible sur le site » (« Logo affiché dans « Ils nous soutiennent ». » ou « Masqué du site, gardé ici. ») ; note « Ce partenaire est aussi bailleur de la subvention « {objet} » : le nom reste lié dans les rapports financiers. » si c’est le cas ; « Monter », « Descendre » ; « Supprimer » ; « Annuler », « Enregistrer ».
- Ajout : « Nouveau partenaire », « Le nom et le logo sont obligatoires. », bouton « Ajouter ».

**Téléphone**

- Liste avec « Pas de lien », « + Ajouter un partenaire », « Logo PNG ou SVG sur fond transparent, carré de préférence. »
- Écran « Modifier un partenaire » : « Logo » avec « Remplacer » et « SVG ou PNG transparent » ; « Nom » ; « Lien (facultatif) » avec « Sans lien, le logo n'est pas cliquable. » ; interrupteur « Visible sur le site » (« Logo affiché dans « Ils nous soutiennent ». » ou « Masqué du site, gardé ici. ») ; note « Ce partenaire est aussi bailleur de la subvention « {objet} » : le nom reste lié dans les rapports financiers. » si c'est le cas ; « Supprimer (administrateur) », « Annuler », « Enregistrer ».

#### Messages

« Ajouté et visible sur le site », « Enregistré et visible sur le site », « {nom} supprimé du site ».

#### User Scenarios & Testing

*Test indépendant* : ajouter un partenaire avec son logo, changer l'ordre, le voir sur le site.

1. **Étant donné** un nouveau partenaire sans nom ou sans logo, **alors** « Ajouter » est grisé.
2. **Quand** je clique « Supprimer » sur ordinateur, **alors** la fiche prévient : « Le logo et le lien disparaissent du site. Réservé aux administrateurs, inscrit au journal. »
3. **Quand** je le fais au téléphone, **alors** « Supprimer ce partenaire ? » dit : « Le logo d'{nom} disparaît du site. Pour le masquer sans le supprimer, désactivez plutôt « Visible sur le site ». »

#### Différences

- « Visible sur le site » et la note de subvention existent aux deux tailles.
- Formats du logo : SVG ou PNG au téléphone ; JPG, PNG ou WebP sur ordinateur. Retenu : accepter les quatre.

#### Requirements

- **FR-001** : Le nom et le logo DOIVENT être obligatoires.
- **FR-002** : Un partenaire sans lien NE DOIT PAS être cliquable sur le site.

#### Contexte technique (pour /speckit.plan)

- CRUD `/api/admin/partenaires`, `PUT …/ordre` ; route `/admin/bureau/partenaires`.

### SPEC 007.3 — Vue « Bureau »

**Spec parente** SPEC 007 (US1) · **Branche** `007.3-liste-bureau` · **Priorité** P1 · **Dépend de** 007, 011.2 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Bureau` (onglet « Bureau · {n} ») | BO-PC-Bureau |

#### Contenu de la vue

**Ordinateur**

- En-tête « Bureau et partenaires », « Les changements sont publiés immédiatement sur le site », lien « Voir sur le site », bouton « Ajouter un membre ».
- Rubriques « Bureau », « Partenaires », « Textes « Devenir partenaire » ». Onglets « Bureau actuel » et « Anciens ». Recherche « Nom ou fonction ».
- Colonnes : « Ordre » (avec la poignée « Glisser pour déplacer »), « Membre » (portrait et nom), « Fonction », « Fonction en arabe » (masquée quand la fiche est ouverte), « Statut ».
- Sélection : « Passer en « Ancien » ».

**Téléphone** : onglets « Bureau · {n} » et « Partenaires · {n} » ; « Maintenez une ligne pour changer l'ordre d'affichage. » ; portrait, nom, fonctions française et arabe ; « + Ajouter un membre » ; « Anciens membres ({n}) ».

#### Messages

« Passés en « Ancien », retirés du site », « Ordre mis à jour sur le site » ; annulables 8 secondes.

#### User Scenarios & Testing

*Test indépendant* : changer l'ordre de deux membres ; le site suit.

1. **Quand** je clique sur un membre, **alors** sa fiche s'ouvre (SPEC 007.1).
2. **Quand** je change de rubrique, **alors** le bouton devient « Ajouter un membre » ou « Ajouter un partenaire » ; il est absent dans la rubrique des textes.
3. **Quand** je fais glisser une ligne par sa poignée sur ordinateur (ou flèches haut et bas sur la poignée), ou que je la maintiens et la déplace au téléphone, **alors** l'ordre du site change.

#### Requirements

- **FR-001** : L'ordre DOIT aussi pouvoir changer par « Monter » et « Descendre » (au téléphone : à ajouter à la maquette).

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/bureau`, `PUT /api/admin/bureau/ordre` ; route `/admin/bureau`.

### SPEC 007.4 — Vue « Anciens membres »

**Spec parente** SPEC 007 (US1) · **Branche** `007.4-anciens-membres` · **Priorité** P2 · **Dépend de** 007.1 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Anciens | `BO-PC-Anciens` (onglet « Anciens ») |

#### Contenu de la vue

**Téléphone** : « Un ancien membre n'apparaît plus sur le site. Son nom reste dans l'historique et dans le journal d'activité. » ; une ligne par personne avec fonction et années (« Trésorier · 2023-2025 ») et le bouton « Réactiver ».

**Ordinateur** : même tableau que la SPEC 007.3, onglet « Anciens ». La colonne « Fonction » ajoute les années (« {fonction} · 2023-2025 »). La fiche affiche « Absent du site · {années} », le « Statut » « Ancien » et le champ « Années au bureau ».

#### User Scenarios & Testing

*Test indépendant* : réactiver un ancien membre ; il revient sur le site.

1. **Quand** je touche « Réactiver » au téléphone, ou que je choisis « Actif » puis « Enregistrer » sur ordinateur, **alors** la personne revient sur le site et dans « Bureau actuel ».

#### Différences

- Les années se lisent aux deux tailles ; elles se saisissent seulement sur ordinateur. À ajouter au téléphone.

#### Requirements

- **FR-001** : Un ancien membre NE DOIT PAS apparaître sur le site.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/bureau?statut=ANCIEN` ; route `/admin/bureau/anciens`.

### SPEC 007.5 — Vue « Recadrer un portrait »

**Spec parente** SPEC 007, SPEC 003.1 · **Branche** `007.5-recadrer-portrait` · **Priorité** P2 · **Dépend de** 003.1 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Recadrage` (à adapter au portrait) | BO-PC-Recadrage |

#### Contenu de la vue

**Ordinateur** : écran commun de la SPEC 003.1, avec un cadre rond et l'aide « Glissez la photo pour bien placer le visage. » L'aperçu montre « La section entière » avec le titre « Le bureau : six étudiants à la tête du club » (« المكتب التنفيذي: ستة طلاب يقودون النادي » en arabe) et tous les membres actifs, puis « Taille réelle » avec le portrait et ses voisins.

#### Messages

« Cadrage prêt : enregistrez la fiche pour le mettre en ligne ».

#### User Scenarios & Testing

*Test indépendant* : cadrer un portrait ; il apparaît ainsi sur le site après « Enregistrer ».

1. **Quand** je déplace la photo, **alors** le portrait change dans la section du site, avec le nom et la fonction en cours de saisie.
2. **Quand** je valide, **alors** je reviens à la fiche ; le site change après « Enregistrer ».

#### Différences

- Le téléphone n'a pas de mode portrait (seulement « Page d'accueil » et « Actualité ») : à dessiner.

#### Requirements

- **FR-001** : Le cadre DOIT être carré, affiché en cercle.

#### Contexte technique (pour /speckit.plan)

- Composant `cjd-recadrage` ; route `/admin/bureau/membres/:id/recadrer`.

### SPEC 007.6 — Vue « Textes Devenir partenaire »

**Spec parente** SPEC 007 (US3) · **Branche** `007.6-textes-devenir-partenaire` · **Priorité** P2 · **Dépend de** 007.3, 011.3 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Bureau` (onglet « Partenaires · {n} », feuille d'édition) | `BO-PC-Bureau` (rubrique « Textes « Devenir partenaire » ») |

#### Contenu de la vue

- Quatre publics fixes : « Grand public et diaspora », « ONG et bailleurs de fonds », « Entreprises privées », « Institutions publiques ».
- **Ordinateur** : onglet « Publics visés » ; recherche « Public ou texte » ; colonnes « Ordre » (avec la poignée « Glisser pour déplacer »), « Public », « Texte en français », « Texte en arabe » ; fiche « Titre en français », « Texte en français », « Titre en arabe », « Texte en arabe », « Monter », « Descendre », « Annuler », « Enregistrer ».
- **Téléphone** : section « Textes « Devenir partenaire » » avec la pastille « Administrateur » ; chaque public indique « FR et AR renseignés » ; une feuille propose « Titre », « Texte », « العنوان », « النص », « Annuler », « Enregistrer ».

#### Messages

« Enregistré et visible sur le site ».

#### User Scenarios & Testing

*Test indépendant* : modifier le texte des entreprises ; la carte du site change.

1. **Quand** j'enregistre, **alors** le site change tout de suite dans les deux langues.

#### Requirements

- **FR-001** : Un public NE DOIT être ni ajouté ni supprimé ; seul son ordre peut changer.

#### Contexte technique (pour /speckit.plan)

- `GET|PUT /api/admin/publics` ; route `/admin/bureau/textes`.

### SPEC 009.1 — Vue « Messages »

**Spec parente** SPEC 009 (US2, US4) · **Branche** `009.1-liste-messages` · **Priorité** P1 · **Dépend de** 009, 011.2 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Messages | `BO-PC-Messages` (liste) |

#### Contenu de la vue

**Ordinateur**

- En-tête « Messages », « Reçus par le formulaire de contact du site · copie envoyée à clubjd2025@gmail.com ».
- Onglets « Tous », « Non lus », « À traiter », « Traités ». Filtres « Profil » (« Parent ou élève », « Futur bénévole », « Donateur », « ONG ou bailleur », « Entreprise ») et « Langue » (« Français », « Arabe »). Recherche « Nom ou mot ».
- Colonnes : « De », « Profil » (masquée quand la fiche est ouverte), « Message » (en gras si non lu), « Reçu », « Statut » (« Non lu », « À traiter », « Traité »).
- Sélection : « Marquer traités », « Supprimer ».

**Téléphone** : bouton « Export CSV » ; recherche « Rechercher un nom, un mot… » ; filtres « Tous ({n}) », « Non lus ({n}) », « Traités » ; « Chaque message est aussi envoyé à {adresse} » ; par message : nom, heure, profil, début du texte, « Traité ».

#### Messages

« {n} messages traités », « {n} messages supprimés », annulables 8 secondes.

#### User Scenarios & Testing

*Test indépendant* : envoyer un message depuis le site ; il arrive en tête, « Non lu ».

1. **Quand** je clique sur un message, **alors** la SPEC 009.2 s'ouvre.
2. **Quand** je recherche un mot, **alors** la liste cherche dans le nom, le texte et le profil, sans tenir compte des accents.
3. **Quand** je sélectionne des messages, **alors** je peux les traiter ou les supprimer ensemble.

#### Différences

- Le téléphone n'a pas l'onglet « À traiter » : à ajouter.
- Export : CSV au téléphone, Excel et PDF sur ordinateur. Retenu : Excel et PDF.

#### Non dessiné

- Passage de « Non lu » à « À traiter » à l'ouverture d'un message. Retenu : oui, le nombre du menu baisse.
- Liste vide avant le premier message.
- Le profil *Institution publique* du formulaire (SPEC 009) manque dans le filtre : à ajouter.

#### Requirements

- **FR-001** : L'export et la suppression DOIVENT être réservés aux administrateurs.
- **FR-002** : Statuts de l'API : `NOUVEAU` (« Non lu »), `LU` (« À traiter »), `TRAITE` (« Traité »).

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/messages?statut=&profil=&langue=&q=&page=`, `GET …/export.xlsx` ; route `/admin/messages`.

### SPEC 009.2 — Vue « Détail d'un message »

**Spec parente** SPEC 009 (US2) · **Branche** `009.2-detail-message` · **Priorité** P1 · **Dépend de** 009.1, 011.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Message | fiche de `BO-PC-Messages` |

#### Contenu de la vue

**Ordinateur** : nom, profil et date ; statut et « Supprimer » ; texte complet ; « Contact », « Langue du site » ; « Répondre sur WhatsApp », « Répondre par e-mail » ; « Note interne, visible par l'équipe seulement » (exemple « ex. Rappelée le 30/09 ») avec « Enregistrer la note » ; en bas « Marquer comme traité » ou « Remettre à traiter ».

**Téléphone** : corbeille « Supprimer le message » ; nom, profil, « Traité » ; « Reçu aujourd'hui à 10:24 · depuis la version arabe du site » ; texte ; « Téléphone » ; « Répondre sur WhatsApp », « Appeler » ; « Note interne » (« Visible seulement par l'équipe ») ; « Marquer comme traité », qui devient « Traité · annuler ».

#### Messages

« Message marqué comme traité », « Message à traiter », « Message supprimé », « Note enregistrée » : annulables 8 secondes. « Réponse prête dans WhatsApp : à vous de l'envoyer », « Réponse prête dans votre messagerie : à vous de l'envoyer ».

#### User Scenarios & Testing

*Test indépendant* : répondre sur WhatsApp, noter, marquer comme traité, annuler.

1. **Quand** je réponds, **alors** WhatsApp ou la messagerie s'ouvre et j'envoie moi-même ; le statut ne change pas.
2. **Quand** je supprime, **alors** le message disparaît sans confirmation et je peux annuler pendant 8 secondes.
3. **Quand** je change de message avec une note non enregistrée, **alors** « Des modifications ne sont pas enregistrées. » s'affiche.

#### Différences

- « Appeler » n'existe qu'au téléphone, « Répondre par e-mail » que sur ordinateur. Retenu : montrer les moyens qui correspondent au contact laissé.
- Au téléphone, « Enregistrer la note » manque : à ajouter.

#### Requirements

- **FR-001** : « Supprimer » DOIT être réservé aux administrateurs.
- **FR-002** : La réponse NE DOIT PAS marquer le message comme traité toute seule.

#### Contexte technique (pour /speckit.plan)

- `GET|PATCH|DELETE /api/admin/messages/{id}` ; route `/admin/messages/:id`. Annuler une suppression : restauration côté API.

### SPEC 010.2 — Vue « Modifier une actualité »

**Spec parente** SPEC 010 (US1, US2) · **Branche** `010.2-modifier-actualite` · **Priorité** P2 · **Dépend de** 010.3, 006.4, 011.3 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Actualite | BO-PC-Actualite |

#### Contenu de la vue

**Ordinateur**

- Titre « Modifier l'actualité » ou « Nouvelle actualité ». En-tête : « Aperçu », « Fermer », bouton principal.
- Langues avec leur état, comme la SPEC 006.3.
- Français : « Titre », « Résumé, pour la liste et le partage », « Texte » avec « Gras », « Italique », « Liste », « Lien ». Arabe : « العنوان », « الملخص », « النص ».
- À droite : « Statut » (« Brouillon », « Programmé », « Publié ») ; « Date affichée », ou « Date et heure de publication » si programmé ; « Photo et aperçu » avec « Recadrer », « Remplacer » ou « Ajouter une photo », et la carte du site (date, titre, résumé).

**Téléphone** : langues ; « Statut » ; date ; « Image de couverture » avec « Recadrer », « Changer » ; « Titre », « Résumé » (« (liste et partage WhatsApp) »), « Texte » avec « Gras », « Italique », « Liste », « Lien » ; en bas « Aperçu » et le bouton principal.

#### Bouton principal

| Statut | Ordinateur | Téléphone |
|---|---|---|
| « Brouillon » | « Enregistrer le brouillon » | « Enregistrer » |
| « Programmé » | « Programmer » | « Programmer » |
| « Publié » | « Publier », ou « Publier les modifications » si déjà en ligne | « Publier » |

Raisons du blocage : « Titre manquant », « Français incomplet », « Photo manquante », « Aucune modification ».

#### Messages

« Brouillon enregistré », « Publication programmée », « Actualité publiée ». Arabe incomplet : « La version arabe est incomplète : elle ne sera pas publiée. »

#### User Scenarios & Testing

*Test indépendant* : programmer une actualité ; elle se publie seule à l'heure dite.

1. **Quand** je choisis « Programmé », **alors** la date devient « Date et heure de publication ».
2. **Étant donné** un brouillon, **alors** le titre français suffit pour enregistrer.
3. **Étant donné** « Programmé » ou « Publié », **alors** titre, résumé, texte et photo sont exigés en français.
4. **Quand** je ferme avec des changements, **alors** l'avertissement de la SPEC 011.3 s'affiche.

#### Différences

- L'aperçu de la carte manque au téléphone : à ajouter.

#### Non dessiné

- Date de programmation passée.

#### Contexte technique (pour /speckit.plan)

- `POST|PUT /api/admin/actualites/{id}`, `POST …/publier`, `POST …/programmer` ; route `/admin/actualites/:id/modifier`.

### SPEC 010.3 — Vue « Actualités »

**Spec parente** SPEC 010 (US3) · **Branche** `010.3-liste-actualites` · **Priorité** P2 · **Dépend de** 010, 011.2 · **Accès** administrateur, éditeur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Actualites | BO-PC-Actualites |

#### Contenu de la vue

**Ordinateur**

- En-tête « Actualités », « Publiées en français et en arabe », bouton « Nouvelle actualité ».
- Onglets « Toutes », « Publiées », « Programmées », « Brouillons ». Filtre « Version arabe ». Recherche « Titre ou résumé ».
- Colonnes : « Titre » (avec photo ; « [Sans titre] » si vide), « Statut », « Version arabe », « Date ». La plus récente en premier.
- Sélection : « Repasser en brouillon ».
- Fiche : « Modifié par {nom}, {jour} » ; « Aperçu du partage » (photo, titre, résumé, « [DOMAINE]/fr/actualites ») ; « Date affichée », « Français », « Arabe » (« Complet » ou « À compléter ») ; publiée : « Partager », « Dépublier », « Modifier » ; sinon « Publier », « Modifier ».

**Téléphone** : bouton « Nouvelle » ; « Toutes ({n}) », « Publiées ({n}) », « Brouillons ({n}) » ; photo, titre, statut, date ou « Pas de date » ; « Le site affiche les 3 dernières actualités publiées. Les brouillons ne sont visibles que dans le backoffice. »

#### Messages

« Actualité publiée », « Actualité repassée en brouillon » : annulables 8 secondes. « Lien de partage copié », « À compléter avant de publier : textes en français et photo ».

#### User Scenarios & Testing

*Test indépendant* : ouvrir une actualité publiée, copier son lien, la dépublier.

1. **Quand** je clique « Partager », **alors** le lien public est copié.
2. **Quand** je publie une actualité incomplète, **alors** l'éditeur s'ouvre avec le message.
3. **Quand** je dépublie, **alors** elle quitte le site et sa page répond 404.

#### Différences

- Le téléphone n'a pas l'onglet « Programmées » ni le partage : à ajouter.

#### Non dessiné

- Date et heure d'une actualité programmée dans la liste.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/actualites?statut=`, `POST …/{id}/publier`, `POST …/{id}/depublier` ; route `/admin/actualites`.

### SPEC 011.1 — Vue « Journal d'activité »

**Spec parente** SPEC 011 (US2, FR-003) · **Branche** `011.1-journal` · **Priorité** P2 · **Dépend de** 011, 011.2 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Journal | BO-PC-Journal |

#### Contenu de la vue

**Ordinateur**

- En-tête « Journal d'activité », « Conservé 24 mois · réservé aux administrateurs ».
- Onglets « Tout », « Finances », « Contenu et messages », « Comptes et connexions ». Filtres « Personne », « Domaine », « Période » (« Aujourd'hui », « 7 derniers jours », « 30 derniers jours »). Recherche « Nom, montant, n° de carte… ».
- Colonnes : « Quand », « Personne », « Action », « Détail », « Domaine ». Sélection : « Exporter la sélection ».
- Fiche : personne et action, date ; « Avant » et « Après » pour une modification ; « Élément », « Domaine », « Personne » ; « Une ligne du journal ne peut être ni modifiée ni supprimée. » ; « Fermer » et « Voir dans {vue} », absent pour une connexion.

| Onglet | Domaines |
|---|---|
| « Finances » | « Caisse », « Cotisations », « Cartes », « Rapports » |
| « Contenu et messages » | « Contenu », « Messages » |
| « Comptes et connexions » | « Utilisateurs », « Connexion » |

**Téléphone** : filtres « Toutes les personnes », « Tous les domaines », « 30 derniers jours » ; activités groupées par jour ; modification écrite « Boubou Camara : Éditeur → Trésorier » ; « Conservé 24 mois. Réservé aux administrateurs. »

#### User Scenarios & Testing

*Test indépendant* : changer un rôle ; la ligne apparaît avec l'ancienne et la nouvelle valeur.

1. **Quand** je clique sur une ligne, **alors** sa fiche s'ouvre avec le lien vers la vue concernée.
2. **Quand** j'exporte, **alors** l'export est lui-même inscrit au journal.

#### Différences

- Période : 30 jours seulement au téléphone, trois choix sur ordinateur. Retenu : proposer les trois partout.

#### Requirements

- **FR-001** : Une ligne du journal NE DOIT être ni modifiable ni supprimable.
- **FR-002** : Une modification DOIT montrer la valeur avant et après.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/journal?domaine=&personne=&periode=&q=&page=`, `GET …/export.xlsx` ; route `/admin/journal`.

### SPEC 011.4 — Vue « Tableau de bord »

**Spec parente** SPEC 011 (US1 à US3) · **Branche** `011.4-tableau-de-bord` · **Priorité** P1 · **Dépend de** 011 · **Accès** tous les rôles, contenu filtré

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Accueil | BO-PC-Accueil |

#### Contenu de la vue

**Ordinateur**

- En-tête : titre, date du jour, recherche « Rechercher une action, un membre… » (six résultats au plus, chacun avec son type, puis « {n} autres : précisez la recherche » ; ou « Aucune action ni aucun membre trouvé. »), boutons « Nouvelle action » (ouvre la vue 006.1), « Dépense » et « Encaisser une cotisation ».
- Quatre repères : « Disponible » (« Octobre : + 62 500 / − 28 900 »), « Cotisations à ce jour » (encaissé sur attendu, pourcentage), « Membres actifs » (« dont 32 à jour »), « Actions sur le site » (« et 1 brouillon »).
- « À faire, du plus urgent au moins urgent » :

| Tâche | Détail | Bouton |
|---|---|---|
| « Valider 2 dépenses » | « Caisse, 20 500 MRU saisis par Dialla Camara » | « Valider » |
| « Clôturer septembre » | « 41 opérations, écart de caisse 0 MRU » | « Contrôler » |
| « Répondre à 4 messages » | « Dont 2 non lus, d'une ONG et d'un futur bénévole » | « Lire » |
| « Publier 2 brouillons » | « Cours de vacances 6AF et 4AS · Actualité de rentrée » | « Relire » |
| « Relancer 9 cotisations » | « 4 000 MRU en retard ou partiels » | « Relancer » |
| « Générer 10 cartes de membre » | « Pour les membres à jour ou exemptés » | « Générer » |
| « Ajouter les numéros Bankily et Masrvi » | « Le bloc « Faire un don » affiche encore des repères » | « Compléter » |
| « Confirmer un chiffre du constat » | « Admis au BEPC 2026 : [57] sur 73 » | « Confirmer » |
| « Traduire une action en arabe » | titre de l'action | « Traduire » |

- « Où est l'argent » : solde des quatre comptes.
- « Activité de l'équipe » : quatre dernières activités et lien « Tout le journal ».

**Téléphone** : « Backoffice C.J.D », « Site en ligne », « Voir le site », profil ; « Bonjour, [Prénom] », « 5 choses demandent votre attention. » ; « À faire » (messages, traduction, brouillons, dépenses, numéros de don) ; « Nouvelle action », « Actualité » ; « Dernières modifications ».

#### User Scenarios & Testing

*Test indépendant* : valider les deux dépenses en attente ; la tâche disparaît et les autres remontent.

1. **Quand** je clique sur le bouton d'une tâche, **alors** la vue concernée s'ouvre.
2. **Étant donné** un éditeur, **alors** il ne voit ni finances ni paramètres. La recherche suit la saisie, sans tenir compte des accents ; « Échap » la vide.

#### Différences

- L'ordre et la liste « À faire » ne sont pas les mêmes. Retenu : ceux de l'ordinateur, à reprendre au téléphone.

#### Non dessiné

- Rien à faire ; tableau de bord d'un éditeur et d'un trésorier.

#### Requirements

- **FR-001** : Les nombres DOIVENT être les mêmes que dans les vues ouvertes.
- **FR-002** : L'ordre des tâches DOIT être celui du tableau ci-dessus.
- **FR-003** : La vue DOIT se charger avec une seule requête, en moins de 1 s.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/tableau-de-bord` ; route `/admin`.

### SPEC 011.5 — Vue « Menu et navigation »

**Spec parente** SPEC 011 (US4) · **Branche** `011.5-menu-navigation` · **Priorité** P1 · **Dépend de** 001 · **Accès** tous les rôles, menus filtrés

| Téléphone | Ordinateur |
|---|---|
| `BoTabbar`, `BO-Mobile-Plus` | `BoSidebar`, `BoSidebar-Reduit`, `BO-PC-Caisse-Reduit` |

#### Contenu de la vue

**Ordinateur** : logo et bouton « Réduire le menu » ou « Déplier le menu » ; « Tableau de bord », puis quatre menus avec icône :

| Menu | Pages, dans l'ordre |
|---|---|
| « Contenu du site » | « Page d'accueil », « Constat et résultats », « Actions », « Actualités », « Bureau », « Partenaires » |
| « Échanges » | « Messages » |
| « Finances » | « Membres », « Caisse », « Cotisations », « Cartes de membre », « Rapports » |
| « Réglages » | « Paramètres du site », « Utilisateurs », « Journal d'activité », « Mon compte » |

En bas : « Voir le site » ; initiales, nom et rôle (ouvre « Mon compte ») ; « Se déconnecter ». Pastilles sur « Échanges » (messages) et « Finances » (dépenses à valider), lues « {n} à traiter ». Menu réduit : 72 px, icônes, pastilles et panneau flottant.

**Téléphone**

- Barre d'onglets : « Accueil », « Actions », « Actualités », « Messages », « Plus ». Pour un trésorier : « Accueil », « Caisse », « Cotisations », « Rapports », « Plus ».
- Écran « Plus » : profil ; « Contenu du site » (« Constat et résultats » avec « 1 à confirmer ») ; « Finances » (« Caisse » avec « 2 à valider », « Cartes de membre » avec « 10 à générer ») ; « Réglages » (« Paramètres du site » avec « 2 à compléter ») ; « Voir le site », « Se déconnecter ».

#### User Scenarios & Testing

*Test indépendant* : réduire le menu, changer de page, recharger ; il reste réduit.

1. **Quand** j'ouvre une page, **alors** son menu est ouvert et sa ligne est repérée ; un seul menu est ouvert à la fois.
2. **Quand** le menu est réduit, **alors** survoler une icône ou l'atteindre au clavier ouvre ses pages.
3. **Quand** la fenêtre fait 1300 px ou moins, **alors** le menu est réduit d'office. « Se déconnecter » ferme la session et affiche la page de connexion.

#### Requirements

- **FR-001** : L'état réduit DOIT être mémorisé sur l'appareil (`cjd-bo-menu-reduit`).
- **FR-002** : Les pastilles DOIVENT se mettre à jour après chaque action, sans recharger la page.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/compteurs` ; composants `cjd-menu` et `cjd-onglets` de la bibliothèque `ui`.
