### SPEC 009.2 — Vue « Détail d'un message »

**Spec parente** SPEC 009 (US2) · **Branche** `034-vues-messages` · **Priorité** P1 · **Dépend de** 009.1, 011.3 · **Accès** administrateur, éditeur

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
