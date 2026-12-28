### SPEC 014.4 — Vue « Fiche d'un membre »

**Spec parente** SPEC 014 (US1 à US3) · **Branche** `014.4-encaisser-relancer-fiche` · **Priorité** P1 · **Dépend de** 014.1, 011.3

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
