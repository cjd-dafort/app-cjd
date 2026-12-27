### SPEC 001.3 — Vue « Utilisateurs : comptes »

**Spec parente** SPEC 001 (US3) · **Branche** `031-vues-connexion-reglages` · **Priorité** P1 · **Dépend de** 001, 011.2, 011.3 · **Accès** administrateur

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
