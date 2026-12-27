### SPEC 015.5 — Vue « Nouvelle subvention »

**Spec parente** SPEC 015 (US2, FR-004) · **Branche** `037-vues-rapports` · **Priorité** P1 · **Dépend de** 015, 011.3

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
