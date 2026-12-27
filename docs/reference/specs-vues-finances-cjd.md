# Specs des vues du backoffice (2/2) — Finances et membres

Version 2.2 — 27 décembre 2026. Une spec par vue, conforme à la maquette « Landing page C.J.D. » du 27 décembre 2026 (éléments disparus remis sur ordinateur).

Comment lire ces specs :

- **La maquette fait foi.** Un texte entre « » est copié mot pour mot de l'écran. `{…}` remplace une valeur qui change.
- **Téléphone** et **Ordinateur** décrivent chaque écran tel qu'il est dessiné, de haut en bas.
- **Différences** : ce qui n'est pas identique entre les deux écrans, et ce qui est retenu.
- **Non dessiné** : règle utile, mais sans écran dans la maquette. À dessiner ou à abandonner avant de coder.
- **Accès** : trésorier et administrateur, sauf mention contraire. Un éditeur reçoit 403.
- Les noms et montants des maquettes sont des exemples.

Les parties communes ne sont pas répétées : listes sur ordinateur (**SPEC 011.2**), saisie, confirmation et annulation (**SPEC 011.3**), recadrage (**SPEC 003.1**).

### SPEC 013.1 — Vue « Détail d'une opération »

**Spec parente** SPEC 013 (US5, US8) · **Branche** `013.1-detail-operation` · **Priorité** P1 · **Dépend de** 013.6

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Operation-Detail | fiche de `BO-PC-Caisse`, puis `BO-PC-Operation-Detail` |

#### Contenu de la vue

**Fiche dans la caisse (ordinateur)** : libellé, « Opération n° {n} » et tiers ; montant et statut ; « Date », « Compte », « Catégorie », « Tiers », « Saisie par » ; « Voir le justificatif » ou « Aucun justificatif joint. » ; en bas « Fermer » et « Modifier ou annuler », qui ouvre la page complète.

**Page complète (téléphone et ordinateur)**

- Montant, libellé, statut « Enregistrée » ou « Annulée ».
- « Date », « Compte », « Catégorie », « Payé à », « Saisie par » (nom, rôle, heure), numéro (« OP-2026-0142 »).
- « Justificatif » avec le nom et le poids du fichier.
- « Historique » : une ligne par changement (« 4 oct. 17:31 — catégorie « Autres dépenses » → « Transport », par Dialla »).
- Règle : « Modifiable par son auteur pendant 7 jours si elle n'est ni validée ni dans un mois clôturé. Sinon, on l'annule : une opération inverse est créée et l'originale reste visible, barrée. Rien n'est jamais supprimé. »
- « Modifier » et « Annuler l'opération ».

**Annulation (fenêtre au téléphone, à la place du justificatif et de l’historique sur ordinateur, où « Agrandir », « Télécharger » et « Fermer » s’ajoutent)** : « Annuler cette opération ? », « Une contre-opération de {montant} sera créée sur Espèces, datée d'aujourd'hui. L'opération d'origine reste visible, barrée. », « Motif de l'annulation (obligatoire) », « Retour », puis « Confirmer » au téléphone ou « Confirmer l'annulation » sur ordinateur.

#### User Scenarios & Testing

*Test indépendant* : annuler une dépense avec un motif ; la contre-opération apparaît, l'originale est barrée.

1. **Quand** je confirme, **alors** le montant est barré, le statut devient « Annulée » et la page dit « Annulée par {nom}, aujourd'hui à {heure}. », puis « Contre-opération créée : » avec le montant, le compte et le motif.
2. **Étant donné** une opération annulée, **alors** « Modifier » et « Annuler l'opération » disparaissent. Sur ordinateur, « Confirmer l’annulation » reste grisé sans motif ; ensuite « Opération annulée, contre-opération créée » s’affiche.

#### Non dessiné

- « Modifier » absent quand la règle des 7 jours l'interdit ; motif vide au téléphone ; annulation d'une cotisation, qui rouvre les mois payés.

#### Requirements

- **FR-001** : Le motif d'annulation DOIT être obligatoire.
- **FR-002** : Rien NE DOIT être supprimé ; l'historique montre chaque valeur avant et après.

#### Contexte technique (pour /speckit.plan)

- `GET|PATCH /api/admin/caisse/operations/{id}`, `POST …/{id}/annuler` ; route `/admin/caisse/operations/:id`.

### SPEC 013.2 — Vue « Justificatif »

**Spec parente** SPEC 013 (FR-005, FR-012) · **Branche** `013.2-justificatif` · **Priorité** P1 · **Dépend de** 013.6

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Justificatif` (plein écran) | `BO-PC-Justificatif` (dans la fiche) |

#### Contenu de la vue

**Téléphone** : « Fermer », « Justificatif · 1 sur 1 » ; image sur fond sombre ; libellé, montant, nom du fichier et « pincez pour zoomer » ; « Agrandir », « Pivoter », « Télécharger ».

**Ordinateur** : montant et statut restent en haut ; image à la place des détails ; nom du fichier ; « Agrandir », « Pivoter », « Télécharger » ; « Revenir aux détails ». « Agrandir » ouvre le reçu sur toute la page, avec « Pivoter », « Télécharger » et « Fermer ». Pour une dépense à valider, « Refuser » et « Valider » restent visibles.

#### User Scenarios & Testing

*Test indépendant* : ouvrir le reçu d'une dépense à valider et la valider sans changer de page.

1. **Quand** je clique « Voir le justificatif », **alors** il s'affiche dans la fiche, sous le montant.
2. **Quand** je clique « Revenir aux détails », **alors** les détails reviennent. « Pivoter » tourne l’image d’un quart de tour, aussi en grand ; « Fermer » ou « Échap » ramène du grand format à la fiche.

#### Différences

- Aucune sur les actions ; le zoom se fait en pinçant au téléphone, avec « Agrandir » sur ordinateur.

#### Non dessiné

- Plusieurs justificatifs pour une opération ; fichier PDF ; fichier illisible.

#### Requirements

- **FR-001** : Le fichier NE DOIT jamais être servi par une adresse publique.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/caisse/justificatifs/{id}` (`Cache-Control: private, no-store`).

### SPEC 013.3 — Vue « Contrôle et clôture »

**Spec parente** SPEC 013 (US6) · **Branche** `013.3-controle-cloture` · **Priorité** P2 · **Dépend de** 013.6, 011.3

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Cloture | BO-PC-Cloture |

#### Contenu de la vue

**Contrôle** (« 1. Contrôle de caisse · Espèces » au téléphone, « Contrôle de caisse, espèces » sur ordinateur) : « Solde théorique », « Montant compté », « Écart » calculé en direct, « Enregistrer le contrôle », « Dernier contrôle : 30 sept. par Dialla Camara, sans écart. »

**Clôture** (« 2. Clôturer septembre 2026 », ou « Clôturer septembre 2026 » sur ordinateur) : quatre vérifications, trois cochées et une en alerte :

- « Aucune opération de septembre à valider »
- « Contrôle des espèces fait le 30 septembre »
- « Tous les justificatifs de dépense présents ({n}) »
- « 1 cotisation encaissée sans reçu envoyé », avec « Le reçu manquant n'empêche pas la clôture. »

Puis « Recettes de septembre », « Dépenses de septembre », le solde de fin de mois des quatre comptes et, sur ordinateur, « Opérations ». Bouton « Clôturer septembre ».

#### Messages

« Contrôle enregistré, caisse juste », « Contrôle enregistré, écart à valider », « Septembre 2026 est clôturé ».

#### User Scenarios & Testing

*Test indépendant* : compter 18 000 pour 18 400 attendus, enregistrer, puis clôturer le mois.

1. **Étant donné** un écart, **alors** « L'écart crée une opération « Écart de caisse », à valider par un autre administrateur. » s'affiche.
2. **Étant donné** aucun écart, **alors** « Caisse juste. Le contrôle est enregistré avec la date et votre nom. » s'affiche.
3. **Quand** je clique « Clôturer septembre », **alors** « Clôturer septembre 2026 ? » prévient : « Aucune opération de septembre ne pourra plus être ajoutée ni modifiée. Une erreur se corrigera par une annulation datée d'octobre. », avec « Retour » et « Confirmer la clôture ».
4. **Quand** je confirme, **alors** la pastille « Clôturé » s'affiche, avec « Septembre est clôturé par {nom}, aujourd'hui. L'action est inscrite au journal. »

#### Textes propres au téléphone

- Écart : « L'écart crée une opération « Écart de caisse » à valider par un administrateur autre que vous. » ou « Caisse juste : le contrôle est enregistré avec la date et votre nom. »
- Confirmation : « Après la clôture, aucune opération de septembre ne pourra être modifiée ni ajoutée. Une erreur se corrigera par une annulation datée d'octobre. », avec « Retour » et « Clôturer ».

#### Non dessiné

- Clôture avec une opération encore à valider (point ouvert n° 29) ; clôture vue par un trésorier.

#### Requirements

- **FR-001** : « Clôturer septembre » DOIT être réservé aux administrateurs (pastille « Administrateur » au téléphone) ; le contrôle est ouvert au trésorier.
- **FR-002** : Les mois DOIVENT être clôturés dans l'ordre.

#### Contexte technique (pour /speckit.plan)

- `POST /api/admin/caisse/controles`, `GET …/clotures/{aaaa-mm}/verifications`, `POST …/clotures/{aaaa-mm}` ; route `/admin/caisse/cloture`.

### SPEC 013.4 — Vue « Nouvelle recette »

**Spec parente** SPEC 013 (US2) · **Branche** `013.4-nouvelle-recette` · **Priorité** P1 · **Dépend de** 013.6, 011.3

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Operation` (type « Recette ») | BO-PC-Recette |

#### Contenu de la vue

**Commun** : type « Recette », « Dépense », « Transfert » ; « Montant » ; « Date » ; « Compte » (« Espèces », « Bankily », « Masrvi », « Compte bancaire ») ; « Catégorie » (« Dons », « Cotisations », « Subventions », « Autres recettes ») ; « Donateur » ; « Libellé » ; « Don anonyme » et « Nom cité dans le bilan public » ; « Justificatif » ; bouton « Enregistrer la recette ».

**Ordinateur**

- En-tête : « Annuler », « Enregistrer et saisir une autre », « Enregistrer la recette ».
- « Le montant d'un don n'est jamais publié, même si le nom est cité. » et « Seulement avec l'accord du donateur. »
- Justificatif « Conseillé » : « Choisir un fichier », « Image ou PDF », puis « Remplacer » et « Retirer ».
- « Effet sur le compte » : « {compte} aujourd'hui », « Recette », « {compte} après ».

**Téléphone** : « Le montant n'est jamais publié » ; justificatif « (conseillé : capture du transfert) » avec « Ajouter une photo », puis « Reprendre » et « Retirer ».

#### Messages

« Opération enregistrée », « Enregistrée, saisissez la suivante ». Raisons du blocage : « Indiquez un montant », « Indiquez un libellé ».

#### User Scenarios & Testing

*Test indépendant* : saisir un don anonyme de 10 000 MRU sur Bankily ; le solde augmente de 10 000.

1. **Quand** j'active « Don anonyme », **alors** le champ « Donateur » disparaît et « Nom cité dans le bilan public » se désactive ; l'inverse est vrai aussi.
2. **Quand** je change de type, **alors** le montant et la date sont gardés.
3. **Quand** je clique « Enregistrer et saisir une autre », **alors** le formulaire se vide en gardant le type.

#### Différences

- « Effet sur le compte » et « Enregistrer et saisir une autre » manquent au téléphone : à ajouter.

#### Non dessiné

- Choix de la subvention pour « Subventions » ; renvoi vers « Encaisser une cotisation » pour « Cotisations » ; doublon possible ; date future ou d'un mois clôturé ; reçu proposé après un don. Les deux choix du donateur s'affichent pour toutes les catégories : à limiter aux dons.

#### Requirements

- **FR-001** : « Don anonyme » et « Nom cité dans le bilan public » DOIVENT être désactivés au départ et s'exclure.

#### Contexte technique (pour /speckit.plan)

- `POST /api/admin/caisse/operations` (`Idempotency-Key`) ; route `/admin/caisse/nouvelle/recette`.

### SPEC 013.5 — Vue « Nouveau transfert »

**Spec parente** SPEC 013 (US4) · **Branche** `013.5-nouveau-transfert` · **Priorité** P1 · **Dépend de** 013.6, 011.3

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Operation` (type « Transfert ») | BO-PC-Transfert |

#### Contenu de la vue

- « Montant », « Date », « Depuis », « Vers », frais avec « Enregistrés comme dépense « Frais financiers ». », « Libellé », « Justificatif », bouton « Enregistrer le transfert ».
- **Ordinateur** : « Frais (facultatif) » ; « Effet sur le compte » avec « {compte} aujourd'hui », « Transfert et frais », « {compte} après » pour chacun des deux comptes.
- **Téléphone** : « Frais de l'opération » et « (facultatif) ».

#### Messages

« Opération enregistrée ». Raisons du blocage : « Indiquez un montant », « Solde insuffisant », « Deux comptes identiques », « Indiquez un libellé ». Dans l'encadré : « Le solde du compte deviendrait négatif. », « Choisissez deux comptes différents. »

#### User Scenarios & Testing

*Test indépendant* : transférer 20 000 MRU de Bankily vers Espèces avec 100 de frais ; Bankily baisse de 20 100, Espèces monte de 20 000.

1. **Étant donné** le même compte au départ et à l'arrivée, **alors** l'enregistrement est bloqué.
2. **Étant donné** un solde de départ insuffisant, frais compris, **alors** l'enregistrement est bloqué.

#### Différences

- L'effet sur les comptes et les blocages manquent au téléphone : à ajouter.

#### Requirements

- **FR-001** : Un transfert NE DOIT compter ni en recette ni en dépense ; seuls ses frais sont une dépense.

#### Contexte technique (pour /speckit.plan)

- `POST /api/admin/caisse/transferts` ; route `/admin/caisse/nouvelle/transfert`.

### SPEC 013.6 — Vue « Caisse »

**Spec parente** SPEC 013 (US1, US8) · **Branche** `013.6-caisse` · **Priorité** P1 · **Dépend de** 013, 011.2

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Caisse | BO-PC-Caisse |

#### Contenu de la vue

**Ordinateur**

- En-tête « Caisse », exercice, boutons « Transfert », « Recette », « Dépense » (principal).
- « Disponible » (« 4 comptes ») ; « Solde du mois » (« + 33 600 MRU », avec « + 62 500 / − 28 900 ») ; puis « Espèces » (« Compté le 30 sept. »), « Bankily » et « Masrvi » (« Mobile money »), « Compte bancaire » (« [Banque à confirmer] »).
- Bandeau « Septembre à clôturer » : « 41 opérations validées, écart de caisse 0 MRU. Espèces attendues aujourd'hui : 18 400 MRU. » et « Contrôler et clôturer ».
- Onglets « Toutes », « À valider », « Recettes », « Dépenses », « Transferts ». Filtres « Période », « Compte », « Catégorie », « Statut » (« À valider », « Enregistrée », « Validée »). Recherche « Libellé, tiers… ».
- Colonnes : « Date », « Libellé », « Catégorie » et « Reçu » (masquées quand la fiche est ouverte), « Compte », « Montant (MRU) », « Statut ». La plus récente en premier.
- Sélection : « Valider », « Justificatifs PDF ».

**Téléphone**

- « Disponible sur les 4 comptes », « Recettes du mois », « Dépenses du mois ».
- « 2 dépenses à valider », « 20 500 MRU · par un administrateur ».
- « Comptes » : toucher un compte filtre la liste ; « Tous les comptes » enlève le filtre.
- « Recette », « Dépense », « Transfert » ; « Contrôle de caisse et clôture du mois ».
- « Dernières opérations » : libellé, date, compte, montant, « À valider » ; ou « Aucune opération ce mois-ci sur ce compte. »

#### Messages

« {n} dépenses validées » (annulable 8 secondes), « Aucune dépense à valider dans la sélection », « Justificatifs réunis en un PDF ».

#### User Scenarios & Testing

*Test indépendant* : filtrer les dépenses sur Espèces ; la liste ne contient que celles-là.

1. **Quand** je clique sur une opération, **alors** sa fiche s'ouvre (SPEC 013.1, ou 013.8 si elle est à valider).
2. **Quand** je valide une sélection, **alors** seules les dépenses à valider changent.

#### Différences

- Le filtre par compte se fait en touchant la carte au téléphone, avec le filtre « Compte » sur ordinateur.

#### Non dessiné

- Opération refusée ou annulée dans la liste ; dépense saisie sans réseau ; caisse sans mois à clôturer.

#### Requirements

- **FR-001** : « Disponible » DOIT être la somme des soldes affichés.
- **FR-002** : Une validation groupée NE DOIT PAS valider les dépenses que j'ai saisies.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/caisse/soldes`, `GET /api/admin/caisse/operations`, `POST …/operations/valider` (liste) ; route `/admin/caisse`.

### SPEC 013.7 — Vue « Nouvelle dépense »

**Spec parente** SPEC 013 (US2, US3) · **Branche** `013.7-nouvelle-depense` · **Priorité** P1 · **Dépend de** 013.6, 011.3

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Operation` (type « Dépense ») | BO-PC-Operation |

#### Contenu de la vue

- « Montant », « Date », « Compte », « Catégorie » (« Cours et fournitures », « Transport », « Restauration », « Communication », « Fonctionnement », « Frais financiers », « Autres dépenses »), « Payé à », « Libellé », « Justificatif », bouton « Enregistrer la dépense ».
- **Ordinateur** : justificatif « Obligatoire » avec la zone « Glissez une image ou un PDF ici », « ou cliquez pour choisir un fichier » (autre fichier : « Choisissez une image ou un PDF »), puis « Remplacer », « Retirer » ; « Effet sur le compte » ; au-dessus du seuil : « Au-dessus de 5 000 MRU : un autre administrateur doit valider cette dépense. » ; « Annuler », « Enregistrer et saisir une autre ».
- **Téléphone** : « Au-delà de 5 000 MRU, la dépense sera validée par un administrateur avant d'entrer dans les rapports. » ; justificatif « (obligatoire) » avec la photo prise, « Reprendre », « Retirer ».

#### Messages

« Dépense envoyée pour validation » au-dessus du seuil, sinon « Opération enregistrée ». Raisons du blocage, dans cet ordre : « Indiquez un montant », « Solde insuffisant », « Justificatif manquant », « Indiquez un libellé ». Dans l'encadré : « Ajoutez un justificatif pour enregistrer la dépense. », « Le solde du compte deviendrait négatif. »

#### User Scenarios & Testing

*Test indépendant* : saisir 8 500 MRU avec un reçu ; la dépense apparaît « À valider ».

1. **Étant donné** exactement 5 000 MRU, **alors** aucune validation n'est demandée ; à 5 001, elle l'est.
2. **Étant donné** aucun justificatif, **alors** l'enregistrement est bloqué.
3. **Étant donné** un solde insuffisant, **alors** l'enregistrement est bloqué.

#### Différences

- L'effet sur le compte et les blocages manquent au téléphone : à ajouter.

#### Non dessiné

- Dépense sans justificatif possible, avec motif (SPEC-013/FR-005) : dans la maquette, le justificatif est toujours obligatoire.

#### Requirements

- **FR-001** : Le seuil DOIT venir du paramètre, 5 000 MRU par défaut ; la validation est demandée **au-dessus** du seuil.
- **FR-002** : Le justificatif DOIT être une image ou un PDF de 10 Mo au plus.

#### Contexte technique (pour /speckit.plan)

- `POST /api/admin/caisse/operations` (multipart, `Idempotency-Key`) ; route `/admin/caisse/nouvelle/depense`.

### SPEC 013.8 — Vue « Valider une dépense »

**Spec parente** SPEC 013 (US3) · **Branche** `013.8-valider-depense` · **Priorité** P1 · **Dépend de** 013.6, 013.2 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Validation | `BO-PC-Validation` (onglet « À valider », fiche ouverte) |

#### Contenu de la vue

**Ordinateur** : fiche de la caisse avec « Saisie par » (« Dialla Camara · trésorière »), « Saisie » (« aujourd’hui à 09:12 »), « Solde après » (« 9 900 MRU »), « Voir le justificatif », « Au-dessus de 5 000 MRU, un administrateur différent de l'auteur valide la dépense. », puis « Historique » (« 09:12 — Saisie par Dialla Camara avec justificatif. », « 09:12 — Mise en attente : montant ≥ seuil de 5 000 MRU ; administrateurs notifiés. », et la décision une fois prise) ; en bas « Refuser » et « Valider ».

**Téléphone** : « Dépense à valider » ; montant, libellé, statut ; « Catégorie », « Compte », « Date », « Payé à », « Saisie par » ; « Justificatif » à toucher pour l'agrandir ; « Seuil de validation : 5 000 MRU. Une dépense ne peut pas être validée par la personne qui l'a saisie. » ; « Refuser », « Valider ».

#### Messages

- Ordinateur : « Dépense validée » et « Dépense refusée : {motif} », annulables 8 secondes.
- Téléphone : « Validée par {nom}, aujourd'hui à {heure}. » et « Refusée — Dialla est prévenue. » avec le motif.

#### User Scenarios & Testing

*Test indépendant* : valider une dépense, annuler, puis la refuser avec un motif.

1. **Quand** je valide, **alors** la dépense passe « Validée » et quitte l'onglet « À valider », dont le nombre baisse.
2. **Quand** je clique « Refuser » sur ordinateur, **alors** « Refuser cette dépense ? » prévient : « Dialla Camara est prévenue avec le motif. La dépense ne comptera pas dans les rapports. » ; je choisis un « Motif (obligatoire) » : « Justificatif illisible ou absent », « Montant à corriger », « Dépense non prévue », et une « Précision (facultatif) » ; puis « Retour » ou « Refuser la dépense ».
3. **Quand** je touche « Refuser » au téléphone, **alors** « Motif du refus (obligatoire) » s'ouvre et le bouton devient « Confirmer le refus ».

#### Différences

- Motif : liste et précision facultative sur ordinateur, texte libre au téléphone. Retenu : l’ordinateur.
- L'annulation pendant 8 secondes manque au téléphone : à ajouter.

#### Non dessiné

- Ma propre dépense, où « Valider » doit être absent ; dépense déjà traitée par un autre administrateur.

#### Requirements

- **FR-001** : L'API DOIT refuser (403) la validation par l'auteur.
- **FR-002** : Une dépense refusée NE DOIT PAS compter dans les rapports.
- **FR-003** : Validation, refus et annulation DOIVENT être inscrits au journal.

#### Contexte technique (pour /speckit.plan)

- `POST /api/admin/caisse/operations/{id}/valider`, `…/refuser` ; route `/admin/caisse?statut=A_VALIDER`.

### SPEC 014.1 — Vue « Registre des membres »

**Spec parente** SPEC 014 (US1) · **Branche** `014.1-registre` · **Priorité** P1 · **Dépend de** 014, 011.2

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Registre | BO-PC-Registre |

#### Contenu de la vue

**Ordinateur**

- En-tête « Membres », bouton « Ajouter un membre ».
- Onglets « Actifs », « Anciens », « Tous ». Filtres « Catégorie » (« Bureau », « Membre actif », « Étudiant·e », « Sympathisant ») et « Cotisation » (« À jour », « Partiel », « En retard », « Exempté »). Recherche « Nom, téléphone ou n° CJD ».
- Colonnes : « Membre », « N° », « Catégorie », « Téléphone », « Cotisation ». Tri par nom.
- Sélection : « Encaisser », « Relancer », « Générer les cartes ».

**Téléphone** : bouton « Ajouter » ; recherche « Nom, téléphone ou n° CJD » ; « Actifs · {n} », « Anciens · {n} » ; nom, numéro, catégorie, cotisation ; « Coordonnées visibles par les trésoriers et les administrateurs seulement. »

#### Messages

« Membre ajouté : {nom} », « Aucun membre en retard dans la sélection », « {n} cartes générées, à retrouver dans Cartes de membre », « Aucune carte générée : ces membres doivent d'abord être à jour ».

#### User Scenarios & Testing

*Test indépendant* : ajouter un membre et le retrouver par son numéro.

1. **Quand** je clique « Ajouter un membre », **alors** la fiche « Nouveau membre » s'ouvre avec son numéro « · numéro attribué » et la date du jour.
2. **Quand** je sélectionne des membres et clique « Encaisser » ou « Relancer », **alors** seuls ceux qui doivent quelque chose se présentent, un par un (SPEC 014.4).

#### Différences

- Aucune : la recherche porte sur le nom, le numéro et le téléphone aux deux tailles, avec ou sans espaces.

#### Non dessiné

- Doublon de numéro de téléphone (annoncé par un texte dans la fiche du téléphone).

#### Requirements

- **FR-001** : L'export DOIT être réservé aux administrateurs.
- **FR-002** : Un numéro de membre NE DOIT jamais être réutilisé.

#### Contexte technique (pour /speckit.plan)

- `GET|POST /api/admin/membres`, `GET …/export.xlsx` ; route `/admin/membres`.

### SPEC 014.2 — Vue « Barème des cotisations »

**Spec parente** SPEC 014 (US4) · **Branche** `014.2-bareme` · **Priorité** P1 · **Dépend de** 014, 011.3 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Bareme | BO-PC-Bareme |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Annuler », « Enregistrer ».
- « Exercice » avec « Du 1er septembre au 31 août. » ; « Périodicité » (« Mensuelle », « Annuelle ») avec « À confirmer par le bureau. »
- Tableau : « Catégorie », « Cotisants », « Montant par mois » (ou « Montant par an »), « Attendu ». Lignes : « Étudiant·e », « Membre actif », « Bureau », « Sympathisant ».
- « Effet du barème » : total « attendus par mois, pour 41 cotisants », « Soit {montant} MRU sur un exercice complet. »
- « Un nouveau montant vaut pour les périodes à venir. Celles déjà dues ou payées gardent l'ancien. », « Les 2 membres exemptés ne sont pas comptés. Une exemption se règle sur la fiche du membre. »

**Téléphone** : pastille « Administrateur » ; « Exercice », « Périodicité », « Catégorie », « Montant par mois » ; « Montants d'exemple à confirmer. » ; « Un nouveau montant s'applique aux périodes à venir. Les périodes déjà dues ou payées gardent l'ancien montant. » ; bouton « Enregistrer le barème ».

#### Messages

« Barème enregistré pour les périodes à venir ». Raisons du blocage : « Aucune modification », « Un montant manque ». Sous le tableau : « Chaque catégorie doit avoir un montant. »

#### User Scenarios & Testing

*Test indépendant* : passer les étudiants de 500 à 300 MRU (20 cotisants) ; l'attendu du mois baisse de 4 000.

1. **Quand** je change un montant, **alors** l'attendu et l'effet sont recalculés avant l'enregistrement.
2. **Quand** je choisis « Annuelle », **alors** la colonne devient « Montant par an » et l'effet « attendus par an ».
3. **Étant donné** un montant vide ou à zéro, **alors** l'enregistrement est bloqué.

#### Différences

- Le nombre de cotisants, l'attendu et l'effet manquent au téléphone : à ajouter.

#### Non dessiné

- Changement de périodicité en cours d'exercice (point ouvert n° 21).

#### Requirements

- **FR-001** : Les périodes déjà dues ou payées DOIVENT garder l'ancien montant.

#### Contexte technique (pour /speckit.plan)

- `GET|PUT /api/admin/cotisations/baremes/{exercice}` ; route `/admin/cotisations/bareme`.

### SPEC 014.3 — Vue « Relancer les retards »

**Spec parente** SPEC 014 (US3) · **Branche** `014.3-relancer` · **Priorité** P2 · **Dépend de** 014.5, 011.3

| Téléphone | Ordinateur |
|---|---|
| `BO-Mobile-Relance` (un membre) | `BO-PC-Relance` (plusieurs membres) |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Fermer », « Passer au suivant », « Ouvrir WhatsApp ».
- À gauche : « Membres en retard · {n} », « Tout cocher » ou « Tout décocher », « {n} sélectionnés », « {n} sur {n} préparés » et sa barre ; par membre : case, nom, montant et mois, « Préparé ».
- À droite : nom, dû et « dernière relance : jamais » ou « aujourd'hui » ; langue « Français » ou « العربية » ; « Message, modifiable » ; « WhatsApp s'ouvre avec le message prêt ; c'est vous qui l'envoyez. La relance est notée au journal. »

**Téléphone** : « Relancer un membre » ; nom, dû, « Dernière relance : jamais » ; « Langue du message » ; « Langue préférée d'Aminata : français. » ; « Message (modifiable) » ; « « Ouvrir WhatsApp » prépare le message dans WhatsApp ; vous l'envoyez vous-même. La relance est notée dans le journal. » ; « Ouvrir WhatsApp ».

#### Texte du message

- Français : « Bonjour {prénom}, c'est Dialla, trésorière du Club des Jeunes de Dafort. Ta cotisation {mois} ({montant} MRU) n'est pas encore réglée. Tu peux payer par Bankily ou Masrvi au [numéro], ou en espèces lors de la prochaine réunion. Merci pour ton soutien ! »
- Arabe : texte de la maquette `BO-PC-Relance`, à relire (point ouvert n° 28).

#### Messages

« Message prêt dans WhatsApp pour {nom} ».

#### User Scenarios & Testing

*Test indépendant* : préparer trois relances à la suite ; chacune est notée.

1. **Quand** je clique « Ouvrir WhatsApp », **alors** le membre est noté « Préparé », l'avancement augmente et le suivant s'affiche.
2. **Quand** je clique « Passer au suivant », **alors** rien n'est noté pour ce membre ; le bouton est grisé s'il n'en reste pas d'autre.
3. **Quand** je change de langue, **alors** le message de cette langue s'affiche ; mes modifications sont gardées pour chaque membre et chaque langue.

#### Non dessiné

- Membre sans téléphone.

#### Requirements

- **FR-001** : Aucun message NE DOIT partir tout seul.
- **FR-002** : La langue de départ DOIT être celle préférée par le membre.

#### Contexte technique (pour /speckit.plan)

- Lien `https://wa.me/…?text=…`, `POST /api/admin/membres/{id}/relances` ; route `/admin/cotisations/relancer`.

### SPEC 014.4 — Vue « Fiche d'un membre »

**Spec parente** SPEC 014 (US1 à US3) · **Branche** `014.4-fiche-membre` · **Priorité** P1 · **Dépend de** 014.1, 011.3

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Membre | fiche de `BO-PC-Registre` et de `BO-PC-Cotisations` |

#### Contenu de la vue

**Fiche du registre (ordinateur)**

- Nom, numéro et « · membre actif » ou « · ancien membre » ; cotisation et « {montant} MRU dus » ou « Aucun montant dû ».
- « Nom », « Téléphone (WhatsApp) », « Langue préférée », « E-mail (facultatif) », « Date d'adhésion », « Catégorie », « Statut » (« Actif », « Ancien »), « Exempté·e de cotisation » (« Non », « Oui »).
- « Encaisser » et « Relancer » si le membre doit quelque chose ; en bas « Annuler » et « Enregistrer », ou « Ajouter ».

**Fiche des cotisations (ordinateur)** : numéro et catégorie ; « {montant} MRU dus » ou « Rien à payer » ; les 12 mois avec leur état ; « Encaisser » et « Relancer », ou « Encaisser d'avance » si tout est payé.

**Étape « Encaisser » (ordinateur)** : « À encaisser » et le total ; mois dus (« 500 dus », « Reste 200 ») et trois mois suivants (« Avance 500 ») ; « Reçu sur le compte » (« Espèces », « Bankily », « Masrvi », « Banque ») ; « Une recette « Cotisations » est créée dans la caisse. Montant partiel ou autre date : formulaire complet. » ; « Retour » et « Encaisser {montant} ».

**Étape « Relancer » (ordinateur)** : langue ; « Message, modifiable » ; « Jamais relancé cette année » ou « Relance préparée aujourd'hui », puis « WhatsApp s'ouvre avec ce texte ; c'est vous qui l'envoyez. » ; « Retour » et « WhatsApp ».

**Téléphone** : « N° de membre », « Cotisation 2026-2027 », « Carte de membre » (« Bloquée tant que non à jour ») ; « Encaisser », « Relancer » ; « Informations » avec les mêmes champs et « Langue des reçus et des relances. » ; « Un membre avec le même téléphone existe déjà ? Le système avertit à l'enregistrement (doublon possible). » ; « Annuler », « Enregistrer ».

#### Messages

« Fiche enregistrée », « {montant} MRU encaissés pour {nom} » : annulables 8 secondes. « Message prêt pour {nom} : envoyez-le dans WhatsApp ».

#### User Scenarios & Testing

*Test indépendant* : encaisser deux mois depuis la fiche ; le statut passe « À jour ».

1. **Quand** je clique « Encaisser », **alors** les mois dus sont déjà choisis ; sans mois choisi, le bouton dit « Choisissez un mois » et reste grisé.
2. **Quand** j'encaisse, **alors** la ligne et les totaux changent tout de suite.
3. **Étant donné** plusieurs membres sélectionnés, **alors** « Membre 1 sur 3 » s'affiche et « Passer » saute au suivant.
4. **Quand** je mets « Exempté·e de cotisation » sur « Oui », **alors** la cotisation devient « Exempté » et plus rien n'est dû.

#### Différences

- Au téléphone, « Encaisser » et « Relancer » ouvrent les vues 014.6 et 014.3 au lieu d'une étape dans la fiche. C'est voulu.

#### Non dessiné

- Motif d'une exemption (SPEC-014/FR-001) ; révocation de la carte d'un ancien membre ; doublon de téléphone sur ordinateur.

#### Requirements

- **FR-001** : L'encaissement DOIT porter sur le membre affiché, sans nouvelle sélection.
- **FR-002** : Annuler DOIT rouvrir les mois et créer la contre-opération.

#### Contexte technique (pour /speckit.plan)

- `GET|PUT /api/admin/membres/{id}`, `POST /api/admin/cotisations/encaissements` ; route `/admin/membres/:id`.

### SPEC 014.5 — Vue « Cotisations »

**Spec parente** SPEC 014 (US3) · **Branche** `014.5-cotisations` · **Priorité** P1 · **Dépend de** 014, 011.2

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Cotisations | BO-PC-Cotisations |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Exercice 2026-2027 » ou « Exercice 2025-2026 » ; « Barème », « Relancer les retards », « Encaisser » (principal).
- Repères : « Encaissé sur l'attendu à ce jour », « À jour », « En retard ou partiel » (avec le montant dû), « Exemptés ».
- Onglets « Tous », « En retard ou partiel », « À jour », « Exemptés ». Filtres « Catégorie » et « Mois dû » (« Septembre dû », « Octobre dû »). Recherche « Nom du membre ».
- Colonnes : « Membre », « Catégorie » (masquée quand la fiche est ouverte), 12 mois de septembre à août, « Dû (MRU) », « Statut ». Les montants dus les plus élevés en premier.
- Légende : « ✓ payé », « ½ partiel », « ! dû », « – exempté » ; un mois à venir est marqué d'un point. Rappel « Barème : [500] MRU par mois, à confirmer. »
- Sélection : « Encaisser », « Relancer ».

**Téléphone** : exercice et nombre de membres ; « Barème » ; « Encaissé sur l'attendu à ce jour » avec sa barre ; nombres « À jour », « En retard », « Exemptés » ; filtres et recherche ; par membre : état et détail (« Doit sept. et oct. · 1 000 MRU », « Payé jusqu'à déc. »), « Relancer » sur un retard ; « Encaisser une cotisation ».

#### User Scenarios & Testing

*Test indépendant* : filtrer les retards ; leur somme est le montant dû affiché en tête.

1. **Quand** je clique sur un membre, **alors** sa fiche s'ouvre (SPEC 014.4).
2. **Quand** je clique « Relancer les retards », **alors** la SPEC 014.3 s'ouvre ; « Encaisser » ouvre la SPEC 014.6.
3. **Étant donné** une sélection sans retard, **alors** « Aucun membre en retard dans la sélection » s'affiche.

#### Requirements

- **FR-001** : L'état d'un mois DOIT avoir un signe et un texte (*septembre : payé*), jamais la couleur seule.
- **FR-002** : L'attendu DOIT s'arrêter au mois en cours.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/cotisations?exercice=&statut=&mois=` ; route `/admin/cotisations`.

### SPEC 014.6 — Vue « Encaisser une cotisation »

**Spec parente** SPEC 014 (US2) · **Branche** `014.6-encaisser` · **Priorité** P1 · **Dépend de** 014.5, 013, 011.3

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Encaissement | BO-PC-Encaissement |

#### Contenu de la vue

**Ordinateur**

- « Membre » : recherche « Nom ou numéro », sept membres au plus avec « {montant} MRU dus » ou « À jour », puis « {n} autres : précisez la recherche » ou « Aucun membre trouvé ».
- « Périodes de {nom} » : 12 mois, « Payé », « 500 dus », « Reste 200 », « Avance 500 », « À venir ». « Cliquez un mois à venir pour le payer d'avance. Barème : [500] MRU par mois, à confirmer. »
- « Montant reçu », « Date », « Reçu sur le compte », « Note (facultatif) ».
- « Récapitulatif » : total, « Exercice », « Périodes », « Dû », « Compte », « Après paiement » (« À jour jusqu’en {mois} », « Partiel · reste {montant} MRU » ou « En retard · reste {montant} MRU ») ; interrupteur « Envoyer le reçu sur WhatsApp » (« Dans la langue du membre ») ; « Une recette « Cotisations » est créée dans la caisse et le reçu est numéroté. »
- Bouton « Encaisser {montant} MRU ».

**Téléphone** : mêmes blocs, avec « Membres en retard » proposés, « Périodes couvertes », « Paiement », « Dû pour {périodes} » ; bouton « Encaisser {montant} MRU » ou « Choisissez une période ».

#### Après l'encaissement

- Ordinateur : « Cotisation encaissée », « {montant} MRU encaissés pour {nom} », la nouvelle situation du membre (« À jour jusqu’en {mois} »…), « Recette créée dans la caisse. » avec « Le reçu est prêt à partir sur WhatsApp. » ou « Le reçu n'a pas été envoyé. » ; « Reçu PDF », « Encaisser un autre membre ».
- Téléphone : « Cotisation encaissée », « Recette créée », « Reçu », « À jour jusqu'en {mois} » ou « Partiel · reste {montant} MRU » ; « Reçu PDF », « WhatsApp », « Encaisser pour un autre membre », « Retour aux cotisations ».

#### User Scenarios & Testing

*Test indépendant* : encaisser 700 pour 1 000 dus ; la vue annonce 300 MRU restants.

1. **Quand** j'ouvre la vue, **alors** les mois dus sont choisis et le montant reçu est égal au dû.
2. **Quand** j'ajoute ou retire un mois, **alors** le montant reçu repart du nouveau dû.
3. **Étant donné** un montant plus petit, **alors** « Paiement partiel : il restera {montant} MRU à payer. » s'affiche et l'encaissement est possible ; au téléphone, la dernière période est marquée « Partielle ».
4. **Étant donné** un montant plus grand, **alors** l'encaissement est bloqué avec « Le montant dépasse le dû. Ajoutez un mois d'avance ou corrigez-le. » et la raison « Montant supérieur au dû ».
5. **Étant donné** aucun mois, ou un montant nul, **alors** le bouton est grisé avec « Choisissez une période » ou « Indiquez le montant reçu ».

#### Textes propres au téléphone

- « Paiement partiel : la dernière période sera marquée Partielle, reste dû {montant} MRU. »
- « Le montant dépasse le dû ({montant} MRU). Ajoutez un mois payé d'avance ou corrigez le montant. »
- « Dans la langue du membre ({langue}) » et « Une recette « Cotisations » est créée dans la caisse, sur le compte choisi. »

#### Différences

- Le quatrième compte s'appelle « Banque » sur ordinateur et « Compte bancaire » au téléphone. Retenu : « Compte bancaire », comme dans la caisse.

#### Non dessiné

- Membre exempté.

#### Requirements

- **FR-001** : Un paiement DOIT toujours créer une opération de caisse.
- **FR-002** : Un paiement partiel DOIT solder les mois choisis du plus ancien au plus récent ; le dernier porte le reste.
- **FR-003** : Un mois déjà payé NE DOIT PAS être cliquable ; les autres se choisissent librement.

#### Contexte technique (pour /speckit.plan)

- `POST /api/admin/cotisations/encaissements` (`Idempotency-Key`) ; route `/admin/cotisations/encaisser`.

### SPEC 015.1 — Vue « Fiche d'une subvention »

**Spec parente** SPEC 015 (US2) · **Branche** `015.1-fiche-subvention` · **Priorité** P1 · **Dépend de** 015, 013

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Subvention | BO-PC-Subvention |

#### Contenu de la vue

Même contenu sur les deux écrans :

- « Accordé », « Reçu », « Dépensé », « Reste » ; barre et « Montants en MRU · 92 % du reçu dépensé ».
- « Bailleur », « Objet », « الموضوع », « Période », « Statut ».
- « Recettes reçues · {n} » : libellé, date, montant.
- « Dépenses financées · {n} » avec « Rattacher » : libellé, montant, numéro de justificatif (J-01…).
- « Si les dépenses rattachées dépassent le montant reçu, un avertissement s'affiche ici. »
- « Modifier », « Rapport PDF », « Excel ». Sur ordinateur, « J-01 » ouvre le justificatif en grand ; « Rattacher » ouvre « Rattacher des dépenses » : « Dépenses de la période, sans subvention. », recherche par libellé, cases à cocher, « Retour » et « Rattacher {n} dépenses ».

#### User Scenarios & Testing

*Test indépendant* : rattacher une dépense ; « Dépensé » et « Reste » changent.

1. **Quand** je clique « Modifier », **alors** la vue 015.5 s'ouvre préremplie.
2. **Quand** j'exporte, **alors** le rapport contient les justificatifs numérotés dans l'ordre. Sur ordinateur, les dépenses rattachées reçoivent le numéro suivant, les totaux changent et « {n} dépenses rattachées » est annulable 8 secondes. Sélection trop élevée : « Avec cette sélection, les dépenses dépassent le montant reçu de {montant} MRU. » ; le rattachement reste possible.

#### Non dessiné

- Au téléphone : liste pour choisir les opérations à rattacher ; avertissement de dépassement, annoncé par un texte. Aux deux tailles : rattacher une recette, détacher une dépense.

#### Requirements

- **FR-001** : Une dépense NE DOIT être rattachée qu'à une seule subvention.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/subventions/{id}`, `POST …/{id}/operations`, `GET …/{id}/rapport.pdf` et `.xlsx` ; route `/admin/subventions/:id`.

### SPEC 015.2 — Vue « Publier la transparence »

**Spec parente** SPEC 015 (US3) · **Branche** `015.2-publier-transparence` · **Priorité** P2 · **Dépend de** 015, 011.3 · **Accès** administrateur

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Transparence | BO-PC-Transparence |

#### Contenu de la vue

**Ordinateur**

- En-tête : « Fermer », « Publier sur le site ».
- « Exercice publié » avec « Seul un exercice clôturé peut être publié. » ; « Phrase de résultat » modifiable ; « Bailleurs et donateurs cités » : cases avec « Bailleur », « Donateur, accord reçu » ou « Donateur, accord non reçu » (case grisée) ; « Seuls les noms avec accord sont publiés. Le montant d'un don ne l'est jamais. » ; « Version en ligne : 15 septembre 2026. »
- « Aperçu sur le site » : « Ressources » et sa répartition (« Dons », « Subventions », « Cotisations », « Autres »), « Dépenses », « Directement pour les élèves », la phrase, « Merci à {noms} » ou « Aucun nom cité ».

**Téléphone** : « Exercice » ; « Version en ligne : publiée le 15 septembre 2026. Republier remplace cet instantané par les chiffres actuels, en français et en arabe. » ; « Ce qui sera publié » avec les mêmes chiffres et la phrase ; « Bailleurs et donateurs cités » avec « Seuls les noms avec accord sont publiés. Les montants individuels des dons ne le sont jamais. » ; « Publier sur le site », confirmé par « Le site affichera ces chiffres figés, en français et en arabe. L'action est inscrite au journal. », « Retour » et « Publier ».

#### Messages

« Bilan 2025-2026 publié en français et en arabe ».

#### User Scenarios & Testing

*Test indépendant* : publier 2025-2026 ; le site affiche les mêmes totaux que l'aperçu.

1. **Quand** je coche ou décoche un nom, **alors** la ligne « Merci à » de l'aperçu change.
2. **Quand** je clique « Publier sur le site » sur ordinateur, **alors** « Publier le bilan 2025-2026 ? » dit : « Il remplace la version du 15 septembre, en français et en arabe. L'action est inscrite au journal. », avec « Retour » et « Confirmer ».
3. **Quand** je confirme, **alors** « Publié aujourd'hui. La section Transparence du site affiche ce bilan. » s'affiche.

#### Différences

- La phrase de résultat n'est modifiable que sur ordinateur. Retenu : modifiable partout.

#### Non dessiné

- Phrase de résultat en arabe : à ajouter, car le bilan est publié dans les deux langues.
- Exercice en cours : la maquette l'interdit.

#### Requirements

- **FR-001** : Aucun montant individuel de don NE DOIT être publié.
- **FR-002** : La version publiée DOIT rester figée jusqu'à la suivante.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/transparence/brouillon?exercice=`, `POST /api/admin/transparence/publier` ; route `/admin/rapports/transparence`.

### SPEC 015.3 — Vue « Rapports : catégories, subventions, soldes »

**Spec parente** SPEC 015 (US1, FR-001) · **Branche** `015.3-rapports-details` · **Priorité** P2 · **Dépend de** 015.4, 011.2

| Téléphone | Ordinateur |
|---|---|
| sections de `BO-Mobile-Rapports` | `BO-PC-Rapports-Categories` (trois onglets) |

#### Contenu de la vue

**Ordinateur** : même en-tête et mêmes repères que la SPEC 015.4, puis une liste par onglet.

| Onglet | Colonnes | Particularités |
|---|---|---|
| « Catégories » | « Catégorie », « Type », « Montant (MRU) », « Part du total » | « Toutes », « Recettes », « Dépenses » ; fiche avec la part et l'exercice |
| « Subventions » | « Financeur », « Projet », « Reçu (MRU) », « Dépensé (MRU) », « Reste (MRU) », « Statut » | bouton « Ajouter » ; filtre « Statut » (« En cours », « Soldée ») ; fiche avec « Ouvrir le détail » et « Rapport (PDF) » |
| « Soldes par compte » | « Compte », « Au 1er sept. 2025 », « Entrées », « Sorties », « Au 31 août 2026 » | rappel « Transferts entre comptes compris » |

**Téléphone** : « Recettes par catégorie » et « Dépenses par catégorie » avec barre, montant et part ; « Subventions » avec « + Ajouter », « Rapport » et « Reçu 150 000 · dépensé 138 200 (92 %) · reste 11 800 ».

#### User Scenarios & Testing

*Test indépendant* : la somme des dépenses par catégorie est égale au total de l'en-tête.

1. **Quand** je clique sur une ligne, **alors** sa fiche s'ouvre.
2. **Quand** je clique « Ouvrir le détail », **alors** la SPEC 015.1 s'ouvre ; « Ajouter » ouvre la SPEC 015.5.

#### Différences

- Les soldes par compte manquent au téléphone : à ajouter.

#### Requirements

- **FR-001** : Les parts DOIVENT être calculées séparément pour les recettes et les dépenses.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/rapports/{exercice}/categories`, `…/subventions`, `…/soldes` ; route `/admin/rapports?vue=`.

### SPEC 015.4 — Vue « Rapports : synthèse »

**Spec parente** SPEC 015 (US1) · **Branche** `015.4-rapports-synthese` · **Priorité** P2 · **Dépend de** 015

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Rapports | BO-PC-Rapports |

#### Contenu de la vue

**Ordinateur**

- En-tête « Rapports », choix « Exercice 2025-2026 » ou « Exercice 2026-2027 », bouton « Bilan de l'AG (PDF) ».
- Repères : « Recettes », « Dépenses », « Résultat de l'exercice », « Disponible au 31 août 2026 ».
- Onglets « Synthèse », « Catégories », « Subventions », « Soldes par compte ».
- « Recettes et dépenses par mois » : graphique de septembre à août, une phrase d'explication, puis « Les opérations à valider sont exclues des rapports (0 sur cet exercice). »
- « Transparence sur le site » : « Publié », date, « Seuls les donateurs qui l'ont accepté sont cités. », « Voir », « Republier ».
- « Exports » : « Journal (Excel) », « Cotisations (Excel) », « Chaque export est inscrit au journal d'activité. »

**Téléphone** : « Exercice 2025-2026 (clôturé) » ; « Recettes », « Dépenses », « Résultat », « Au 31 août 2026 » ; graphique avec « Touchez une barre pour le montant exact. » ; catégories et subventions (SPEC 015.3) ; transparence avec « Voir sur le site » et « Republier (administrateur) » ; « Bilan de l'AG · PDF », « Journal des opérations · Excel », « Cotisations par membre · Excel ».

#### Messages

« Bilan de l'AG (PDF) prêt », « Journal des opérations (Excel) prêt », « Cotisations par membre (Excel) prêt ».

#### User Scenarios & Testing

*Test indépendant* : changer d'exercice ; les chiffres et les exports changent.

1. **Quand** je survole ou touche une barre, **alors** le mois et les deux montants s'affichent.
2. **Quand** je clique « Republier », **alors** la vue 015.2 s'ouvre avant toute publication.

#### Non dessiné

- Chiffres modifiés depuis la publication ; dépenses encore à valider ; exercice sans opération.

#### Requirements

- **FR-001** : Le graphique DOIT être lisible au clavier et par un lecteur d'écran.
- **FR-002** : Le bilan DOIT contenir les lignes de signature du trésorier et du président.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/rapports/{exercice}`, `GET …/bilan.pdf`, `GET …/journal.xlsx`, `GET …/cotisations.xlsx` ; route `/admin/rapports`.

### SPEC 015.5 — Vue « Nouvelle subvention »

**Spec parente** SPEC 015 (US2, FR-004) · **Branche** `015.5-nouvelle-subvention` · **Priorité** P1 · **Dépend de** 015, 011.3

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Subvention-Form | BO-PC-Subvention-Form |

#### Contenu de la vue

**Commun** : « Bailleur », « Objet », « الموضوع », « Montant accordé (MRU) », « Statut » (« Accordée », « En cours », « Clôturée »), « Début », « Fin », convention, « Annuler », « Enregistrer ».

**Ordinateur** : bailleur parmi « AJDD », « UDDS », « UJDG », « Autre bailleur », avec « Un partenaire affiche son logo dans le rapport. » ; « Nom du bailleur » si « Autre bailleur » ; « Convention signée (facultatif) » avec « Ajouter le PDF signé » ou « Retirer », et « Stockée dans l'espace privé du club. » ; à droite, future fiche : logo, montant, objet, « Période », « Reçu » et « Dépensé » à 0 MRU ; « Après l'enregistrement, rattachez les recettes reçues et les dépenses financées depuis la fiche de la subvention ou la saisie d'une opération. »

**Téléphone** : « AJDD (partenaire) », « Autre bailleur… » ; « Lier au partenaire affiche son logo dans le rapport. » ; « Convention (facultatif) », « Stockée dans l'espace privé. »

#### Messages

« Subvention enregistrée ». Raisons du blocage : « Dates à corriger », « Indiquez un montant », « Indiquez un objet », « Nommez le bailleur ». Sous les dates : « La date de fin est avant la date de début. »

#### User Scenarios & Testing

*Test indépendant* : créer une subvention AJDD de 150 000 MRU ; sa fiche s'ouvre avec 0 reçu et 0 dépensé.

1. **Quand** je saisis, **alors** la future fiche se met à jour à droite.
2. **Étant donné** une fin avant le début, un montant ou un objet français vide, ou un autre bailleur sans nom, **alors** « Enregistrer » est grisé avec la raison.

#### Différences

- « Nom du bailleur » n'est pas dessiné au téléphone : à ajouter.

#### Requirements

- **FR-001** : La convention DOIT être un PDF stocké dans l'espace privé.

#### Contexte technique (pour /speckit.plan)

- `POST /api/admin/subventions`, `PUT …/{id}` ; route `/admin/subventions/nouvelle`.

### SPEC 021.1 — Vue « Carte d'un membre »

**Spec parente** SPEC 021 (US1, US2, US4) · **Branche** `021.1-carte-membre` · **Priorité** P1 · **Dépend de** 021.3, 011.3

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Carte | fiche de `BO-PC-Cartes` |

#### Contenu de la vue

**Ordinateur**

- « Recto » et « Verso » ; état ; carte en grand (`Carte-Membre`) ; sans carte générée, « QR à venir ». Le verso porte le texte complet : « Cette carte atteste que son titulaire est membre du Club des Jeunes de Dafort pour l’exercice 2026-2027. Elle est strictement personnelle. », « Vérifier cette carte », « Scannez le QR code au recto, ou ouvrez [DOMAINE]/verifier et saisissez : » et le code, récépissé et téléphone du club, avec les mêmes informations en arabe.
- « Cliquez sur la photo pour la recadrer. » et « Retirer », ou « Sans photo, la carte affiche les initiales. »
- Selon l'état :

| État | Informations | Boutons |
|---|---|---|
| « Active » | « Code », « Émise le », « Vérifications », « Cotisation » | « PDF », « Image », « Envoyer sur WhatsApp », « Voir la page de vérification » ; en bas « Réémettre », « Révoquer » |
| « À générer » | « Cotisation », « Valable jusqu'au » | « Générer la carte » |
| « Bloquée » | « En retard · doit sept. et oct. » ou « Partiel · reste 200 MRU sur oct. », puis « Carte bloquée : la cotisation n'est pas à jour. Encaissez-la pour pouvoir générer la carte. » | « Encaisser la cotisation » |
| « Révoquée » | « Code », « Motif », « Révoquée par » | « Réémettre la carte » |

**Téléphone** : « Carte de {nom} » ; carte à toucher (« Touchez la carte pour voir le verso, la photo pour la modifier ») ; « Carte active » et « Émise le 2 octobre 2026 · valable jusqu'au 31 août 2027 (exercice 2026-2027). » ; « N° de membre », « Code », « Cotisation », « Vérifications » ; « Envoyer sur WhatsApp », « PDF », « Image », « Voir la page de vérification » ; « Gérer la carte » avec « Réémettre (carte perdue) » et « Révoquer la carte ».

#### Messages

« Carte générée pour {nom} » (annulable 8 secondes), « Carte révoquée, action inscrite au journal », « Nouvelle carte émise pour {nom} », « Carte prête dans WhatsApp : à vous de l'envoyer », « Carte PDF prête », « Image PNG prête ».

#### User Scenarios & Testing

*Test indépendant* : générer une carte, la révoquer ; le scan affiche « Carte révoquée ».

1. **Quand** je clique « Révoquer » sur ordinateur, **alors** « Révoquer la carte de {nom} ? » prévient : « Le prochain scan affichera « Carte révoquée ». L'action est réservée aux administrateurs et inscrite au journal. » ; je choisis un motif (« Carte perdue ou volée », « Membre exclu ou démissionnaire », « Erreur sur la carte ») et une « Précision (facultatif) », puis « Retour » ou « Révoquer la carte ».
2. **Quand** je clique « Réémettre », **alors** « Une nouvelle carte est créée avec un nouveau code. L'ancienne affichera « Carte remplacée » au prochain scan. Le numéro de membre ne change pas. » s'affiche avant confirmation.
3. **Quand** je révoque au téléphone, **alors** « Révoquer la carte ? » demande un motif et l'état devient « Carte révoquée ».

#### Différences

- Motifs au téléphone : « Carte perdue », « Départ du club », « Erreur de saisie ». Retenu : ceux de l'ordinateur, avec la précision.
- Sur la maquette du téléphone, « PDF » ouvre par erreur la fenêtre de réémission et « Réémettre (carte perdue) » n'ouvre rien : à corriger.
- Les états « À générer » et « Bloquée » ne sont pas dessinés au téléphone : à ajouter.

#### Non dessiné

- Carte active d'un membre en retard (point ouvert n° 23).

#### Requirements

- **FR-001** : Révoquer DOIT être réservé aux administrateurs.
- **FR-002** : Une révocation et une réémission NE DOIVENT PAS être annulables.
- **FR-003** : L'image envoyée DOIT contenir le recto et le verso.

#### Contexte technique (pour /speckit.plan)

- `POST /api/admin/membres/{id}/cartes`, `GET /api/admin/cartes/{id}/carte.pdf` et `.png`, `POST …/revoquer`, `POST …/reemettre` ; route `/admin/cartes/:id`.

### SPEC 021.2 — Vue « Photo de la carte »

**Spec parente** SPEC 021 (US1, scénario 4), SPEC 003.1 · **Branche** `021.2-photo-carte` · **Priorité** P2 · **Dépend de** 021.1, 003.1

| Téléphone | Ordinateur |
|---|---|
| `PhotoMembre`, ouvert depuis `BO-Mobile-Carte` | recadrage ouvert depuis la fiche de `BO-PC-Cartes` |

#### Contenu de la vue

**Sur la carte** : sans photo, « Ajouter une photo » dans l'emplacement ; avec photo, « Modifier la photo ».

**Téléphone**, feuille « Ajouter une photo » ou « Modifier la photo »

- Choix : « Prendre une photo », « Choisir dans la galerie », « Prenez le visage de face, bien éclairé. Vous pourrez recadrer juste après. »
- Recadrage 4:5 : « Zoomez, puis glissez la photo pour placer le visage dans le cadre », « Zoom · {n} % » (100 à 300), quatre flèches, « Choisir une autre photo ».
- « Le code de vérification ne change pas. La carte déjà imprimée reste valable, avec l'ancienne photo. »
- « Supprimer la photo », « Enregistrer la photo ».

**Ordinateur** : écran commun de la SPEC 003.1, au format 4:5, avec « Aperçu de la carte » et « La carte, recto » ; « Le code de vérification ne change pas. Une carte déjà imprimée reste valable, avec l'ancienne photo. »

#### Messages

- Téléphone : « Photo enregistrée. Le code reste le même : téléchargez à nouveau la carte pour l'imprimer. »
- Ordinateur : « Photo enregistrée : téléchargez à nouveau la carte pour l'imprimer », « Photo retirée : la carte affichera les initiales » ; annulables 8 secondes.
- Erreurs au téléphone : « Ce fichier n'est pas une photo JPG, PNG ou WebP. Choisissez-en un autre. », « Cette photo dépasse 5 Mo. Choisissez une photo plus légère. », « La photo n'a pas pu être lue. Réessayez. » Sur ordinateur : « Choisissez une image JPG, PNG ou WebP », « Cette image ne s'ouvre pas. Essayez-en une autre. »

#### User Scenarios & Testing

*Test indépendant* : ajouter une photo à une carte sans photo ; la carte et la liste l'affichent.

1. **Quand** je choisis une photo, **alors** le recadrage s'ouvre tout de suite.
2. **Quand** je clique « Retirer » sur ordinateur, **alors** les initiales reviennent et je peux annuler pendant 8 secondes.
3. **Quand** je touche « Supprimer la photo » au téléphone, **alors** « Supprimer la photo ? » dit : « La carte affichera les initiales {initiales} à la place. Vous pourrez ajouter une nouvelle photo à tout moment. »

#### Différences

- La limite de 5 Mo n'est annoncée qu'au téléphone. Retenu : 5 Mo partout.

#### Requirements

- **FR-001** : Changer la photo NE DOIT PAS changer le code de la carte.
- **FR-002** : La photo DOIT rester dans l'espace privé.

#### Contexte technique (pour /speckit.plan)

- `PUT|DELETE /api/admin/membres/{id}/photo` ; composant `cjd-recadrage`.

### SPEC 021.3 — Vue « Cartes de membre »

**Spec parente** SPEC 021 (US1, US2) · **Branche** `021.3-liste-cartes` · **Priorité** P1 · **Dépend de** 021, 011.2

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Cartes | `BO-PC-Cartes` (liste) |

#### Contenu de la vue

**Ordinateur**

- En-tête « Cartes de membre », « Exercice 2026-2027 · valables jusqu'au 31 août 2027 », boutons « Planche A4 » et « Générer les cartes à jour ({n}) ».
- Onglets « Toutes », « Actives », « À générer », « Bloquées », « Révoquées ». Filtres « Catégorie » et « Cotisation ». Recherche « Nom ou numéro ».
- Colonnes : « Membre » (photo ou initiales), « N° », « Catégorie » (masquée quand la fiche est ouverte), « Cotisation », « Carte ».
- Sélection : « Générer », « Planche A4 ».

**Téléphone** : nombres « Actives », « À générer », « Bloquées » ; filtres « Toutes », « À générer », « Actives », « Révoquées » ; par membre : numéro, catégorie, carte et cotisation (« En retard · doit sept. et oct. ») ; « Planche A4 », « Générer 10 cartes ».

#### Messages

« {n} cartes générées » (annulable 8 secondes), « Aucune carte à générer dans la sélection », « Planche A4 prête : {n} cartes ».

#### User Scenarios & Testing

*Test indépendant* : générer les 10 cartes ; l'onglet « À générer » tombe à 0 et « Actives » passe à 34.

1. **Quand** je génère les cartes à jour, **alors** seules celles des membres à jour ou exemptés sont créées ; le bouton est grisé s'il n'y en a aucune.
2. **Quand** je demande une planche sans sélection, **alors** elle contient toutes les cartes actives ; avec une sélection, les cartes choisies.

#### Différences

- Le filtre « Bloquées » manque au téléphone : à ajouter.

#### Non dessiné

- Sélection contenant des cartes bloquées ou révoquées pour une planche : elles DOIVENT être ignorées.

#### Requirements

- **FR-001** : Une seule carte active DOIT exister par membre et par exercice.
- **FR-002** : La planche DOIT être un PDF de 10 cartes par page, recto puis verso.
- **FR-003** : La génération groupée DOIT être inscrite au journal, membre par membre.

#### Contexte technique (pour /speckit.plan)

- `GET /api/admin/cartes?exercice=&statut=`, `POST /api/admin/cartes/generer`, `POST /api/admin/cartes/planche.pdf` ; route `/admin/cartes`.
