### SPEC 001.2 — Vue « Mon compte »

**Spec parente** SPEC 001 (US4) · **Branche** `031-vues-connexion-reglages` · **Priorité** P2 · **Dépend de** 001.5 · **Accès** tous les rôles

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
