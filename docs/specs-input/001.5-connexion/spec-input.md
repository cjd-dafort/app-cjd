### SPEC 001.5 — Vue « Connexion »

**Spec parente** SPEC 001 (US1, US2) · **Branche** `031-vues-connexion-reglages` · **Priorité** P1 · **Dépend de** 001 · **Accès** public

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
