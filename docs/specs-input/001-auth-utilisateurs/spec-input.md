### SPEC 001 — Authentification et gestion des utilisateurs

**Branche** `001-auth-utilisateurs` · **Priorité** P1 · **Dépend de** —

#### User Scenarios & Testing

**US1 — Se connecter par lien magique (P1)**
Un membre du bureau saisit son e-mail et reçoit un lien de connexion, sans mot de passe à retenir.
*Pourquoi* : la plupart des membres utilisent le backoffice au téléphone et oublient leurs mots de passe.
*Test indépendant* : avec un compte existant, demander un lien, l'ouvrir, arriver sur le tableau de bord.

1. **Étant donné** un compte actif `dialla@…`, **quand** je saisis cette adresse et valide, **alors** l'écran « Vérifiez votre boîte e-mail » s'affiche et un e-mail contenant un lien est envoyé.
2. **Étant donné** une adresse inconnue, **quand** je la saisis, **alors** le même écran s'affiche (on ne révèle pas si le compte existe) et aucun e-mail n'est envoyé.
3. **Étant donné** un lien reçu il y a moins de 15 minutes et jamais utilisé, **quand** je l'ouvre, **alors** je suis connecté et redirigé vers le tableau de bord.
4. **Étant donné** un lien déjà utilisé ou vieux de plus de 15 minutes, **quand** je l'ouvre, **alors** un message m'invite à demander un nouveau lien.

**US2 — Se connecter par e-mail et mot de passe (P1)**
Un membre qui a défini un mot de passe peut l'utiliser à la place du lien.
*Test indépendant* : basculer sur « Utiliser un mot de passe », se connecter.

1. **Étant donné** un compte avec mot de passe, **quand** je saisis les bons identifiants, **alors** je suis connecté.
2. **Étant donné** de mauvais identifiants, **quand** je valide, **alors** le message « E-mail ou mot de passe incorrect » s'affiche, sans préciser lequel est faux.
3. **Étant donné** 5 échecs en 15 minutes pour une même adresse ou IP, **quand** je réessaie, **alors** la connexion est refusée pendant 15 minutes.
4. **Quand** je clique « Mot de passe oublié ? », **alors** je reçois un lien magique qui me connecte et m'amène au formulaire de changement de mot de passe.

**US3 — Inviter et gérer les membres (P1, administrateur)**
L'administrateur invite un membre, choisit son rôle, peut le désactiver.
*Test indépendant* : inviter `oumar@…` comme Éditeur, il reçoit un e-mail, se connecte, ne voit pas « Paramètres ».

1. **Quand** l'administrateur invite une adresse avec un nom et un rôle, **alors** un compte « Invité » est créé et un e-mail d'invitation (lien valable 7 jours) est envoyé.
2. **Étant donné** un Éditeur connecté, **quand** il ouvre une URL réservée à l'administrateur, **alors** l'API répond 403 et l'interface affiche « Accès réservé aux administrateurs ».
3. **Étant donné** un Trésorier connecté, **quand** il ouvre les actions ou les paramètres, **alors** l'accès est refusé (403) ; **étant donné** un Éditeur, **quand** il ouvre la caisse, **alors** l'accès est refusé (403).
4. **Quand** l'administrateur désactive un compte, **alors** les sessions ouvertes de ce compte sont fermées immédiatement.
5. **Étant donné** un seul administrateur actif, **quand** on essaie de le désactiver ou de le rétrograder, **alors** l'action est refusée.

**US4 — Se déconnecter et gérer son compte (P2)**
1. **Quand** je clique « Se déconnecter », **alors** ma session est détruite et j'arrive sur l'écran de connexion.
2. **Quand** je définis ou change mon mot de passe, **alors** il doit faire au moins 10 caractères, et mes autres sessions sont fermées.

#### Edge Cases
- Plusieurs liens demandés à la suite : seul le dernier est valable.
- Lien ouvert sur un autre appareil que celui qui l'a demandé : accepté (cas fréquent : demande sur PC, ouverture au téléphone).
- Session inactive depuis 30 jours : expirée.
- E-mail saisi avec majuscules ou espaces : normalisé avant comparaison.

#### Requirements

- **FR-001** : Le système DOIT permettre la connexion par lien magique à usage unique, valable 15 minutes.
- **FR-002** : Le système DOIT permettre la connexion par e-mail + mot de passe pour les comptes qui en ont défini un.
- **FR-003** : Le système NE DOIT PAS révéler si une adresse correspond à un compte.
- **FR-004** : Le système DOIT limiter les tentatives : 5 échecs / 15 min par adresse et par IP ; 3 demandes de lien / 15 min par adresse.
- **FR-005** : Le système DOIT gérer trois rôles : **Administrateur** (tout, y compris la validation des dépenses), **Éditeur** (actions, actualités, bureau, partenaires, messages) et **Trésorier** (finances : SPEC 013 à 015). Un compte a un seul rôle.
- **FR-006** : Seul un administrateur DOIT pouvoir inviter, modifier le rôle, désactiver ou réactiver un compte.
- **FR-007** : Le système DOIT garantir qu'il reste au moins un administrateur actif.
- **FR-008** : La liste des utilisateurs DOIT afficher : nom, e-mail, rôle, méthode de connexion (lien / mot de passe), dernière activité.
- **FR-009** : Les sessions DOIVENT expirer après 30 jours d'inactivité et être révocables.
- **FR-010** : Chaque connexion, invitation, changement de rôle et désactivation DOIT être inscrit au journal d'activité.

**Key Entities**
- **Utilisateur** : nom, e-mail (unique), rôle, statut (`INVITE`, `ACTIF`, `DESACTIVE`), hash du mot de passe (facultatif), dernière activité, initiales (calculées).
- **Jeton de connexion** : hash du jeton, utilisateur, type (`CONNEXION`, `INVITATION`, `REINITIALISATION`), expiration, utilisé le.
- **Session** : utilisateur, créée le, dernière activité, appareil (user-agent abrégé).

#### Success Criteria
- **SC-001** : Un membre se connecte au téléphone en moins de 1 minute, ouverture de l'e-mail comprise.
- **SC-002** : 100 % des routes `/api/admin/**` refusent une requête sans session valide (test automatisé sur toutes les routes).
- **SC-003** : Un Éditeur ne peut atteindre aucune fonction réservée à l'administrateur, ni par l'interface ni par l'API ; un Trésorier ne peut atteindre aucune fonction de contenu ou de paramètres, et un Éditeur aucune fonction de finances.

#### Points ouverts
- `[NEEDS CLARIFICATION: le lien magique doit-il ouvrir la session dans le navigateur où il est cliqué, même s'il diffère de celui de la demande ? — hypothèse retenue : oui]`
