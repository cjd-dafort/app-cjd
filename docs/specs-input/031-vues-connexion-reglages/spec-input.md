### SPEC 031 — Vues PC : Connexion, comptes et paramètres

**Type** lot de vues du backoffice · **Branche** `031-vues-connexion-reglages` · **Priorité** P1 · **Dépend de** 011.2, 011.3

Mettre les vues PC de ce domaine en conformité avec la maquette du 27 décembre 2026 (version `1798353991-c599`) et avec les specs de vues de la spec fonctionnelle v1.9. Le contenu, les scénarios et les exigences de chaque vue sont dans son propre `spec-input.md` ; ils font partie de cette spec et ne sont pas recopiés ici.

### Vues du lot, dans l'ordre de réalisation

| Vue | Nom | Priorité | Nature | Entrées | Planches PC |
|---|---|---|---|---|---|
| 001.5 | « Connexion » | P1 | nouvelle spec | `docs/specs-input/001.5-connexion/` | BO-PC-Connexion |
| 001.1 | « Mot de passe oublié » | P1 | mise à jour | `docs/specs-input/001.1-mot-de-passe-oublie/` | BO-PC-MotDePasse |
| 001.2 | « Mon compte » | P2 | mise à jour | `docs/specs-input/001.2-mon-compte/` | BO-PC-Compte |
| 001.3 | « Utilisateurs : comptes » | P1 | mise à jour | `docs/specs-input/001.3-utilisateurs-roles/` | BO-PC-Utilisateurs |
| 001.4 | « Rôles et permissions » | P2 | nouvelle spec | `docs/specs-input/001.4-roles-permissions/` | BO-PC-Utilisateurs-Roles |
| 002.1 | « Paramètres du site » | P1 | nouvelle spec | `docs/specs-input/002.1-parametres/` | BO-PC-Parametres |

### Ce qui change sur les planches PC depuis le 26 décembre

Relevé d'après les textes des planches ; les changements purement visuels sont à lire dans la planche.

- **001.5** : Écran redessiné : panneau bleu à motif, colonnes proportionnelles, erreur « Saisissez une adresse e-mail valide. ».
- **001.1** : Écran redessiné avec le panneau de gauche de la connexion ; solidité en direct (« trop court », « solide ») ; « Les deux saisies ne sont pas identiques. ».
- **001.2** : Menu : « Voir le site » ajouté (lot 030) ; aucun autre texte changé.
- **001.3** : « Le changement prend effet à la prochaine action de la personne. » affiché au changement de rôle.
- **001.4** : Même planche que les comptes, onglet des rôles ; mêmes changements que 001.3.
- **002.1** : Menu : « Voir le site » et « Se déconnecter » ajoutés (lot 030) ; aucun autre texte changé.

### User Scenarios & Testing

**US1 — Retrouver chaque vue conforme à la maquette (P1)** *Test indépendant* : ouvrir chaque vue du lot en 1440 px et la comparer à sa planche.

1. **Quand** j'ouvre une vue du lot sur ordinateur, **alors** ses textes, ses actions et ses états sont ceux de sa planche PC et de son `spec-input.md`.
2. **Étant donné** les scénarios d'acceptation du `spec-input.md` de chaque vue, **alors** chacun est couvert par un test.
3. **Quand** j'ouvre la même vue au téléphone (390 px), **alors** rien n'a régressé par rapport à l'existant.

### Requirements

- **FR-001** : Chaque vue du lot DOIT respecter les exigences `FR-xxx` de son `spec-input.md`, citées sous la forme `SPEC-NNN.x/FR-xxx`.
- **FR-002** : Les listes suivent la SPEC 011.2, la saisie et les confirmations la SPEC 011.3, le recadrage la SPEC 003.1 ; ces règles NE DOIVENT PAS être redéfinies dans le lot.
- **FR-003** : Sur une règle métier, la spec parente fait foi ; sur l'écran, la maquette fait foi.

### Écarts entre téléphone et ordinateur (hors lot)

Le périmètre retenu est le PC : les planches mobiles n'ont pas changé. Les ajouts au téléphone demandés par la Doc sont listés ici sans être planifiés `[NEEDS CLARIFICATION: les livrer dans ce lot, ou dans une spec mobile à part une fois les écrans dessinés ?]`.

- **001.2** : Le bouton pour enregistrer le nom manque au téléphone : à ajouter.
- **001.3** : La confirmation avant de désactiver manque au téléphone : à ajouter. Le filtre « Invitations » du téléphone correspond au filtre « Statut » de l'ordinateur.
- **002.1** : Manquent au téléphone : « Nom », « الاسم », « Date de création », le logo et « Annuler ». À ajouter.

### Non dessiné

À dessiner ou à abandonner avant de coder.

- **001.5** : Mot de passe faux ; connexion bloquée après 5 échecs ; lien expiré.
- **001.1** : Lien expiré ou déjà utilisé ; au téléphone, mots de passe différents ou trop courts.
- **001.3** : E-mail invalide ou déjà utilisé lors d'une invitation.
- **002.1** : Numéro de téléphone invalide (8 chiffres attendus, SPEC 002) ; modification au même moment par deux administrateurs.
