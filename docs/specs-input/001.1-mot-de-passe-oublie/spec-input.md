### SPEC 001.1 — Vue « Mot de passe oublié »

**Spec parente** SPEC 001 (US2) · **Branche** `031-vues-connexion-reglages` · **Priorité** P1 · **Dépend de** 001.5 · **Accès** public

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
