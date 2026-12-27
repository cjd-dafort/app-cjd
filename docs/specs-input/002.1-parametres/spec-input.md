### SPEC 002.1 — Vue « Paramètres du site »

**Spec parente** SPEC 002 · **Branche** `031-vues-connexion-reglages` · **Priorité** P1 · **Dépend de** 002, 011.3 · **Accès** administrateur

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
