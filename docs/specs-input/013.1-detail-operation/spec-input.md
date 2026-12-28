### SPEC 013.1 — Vue « Détail d'une opération »

**Spec parente** SPEC 013 (US5, US8) · **Branche** `035-vues-caisse` · **Priorité** P1 · **Dépend de** 013.6

| Téléphone | Ordinateur |
|---|---|
| BO-Mobile-Operation-Detail | fiche de `BO-PC-Caisse`, puis `BO-PC-Operation-Detail` |

#### Contenu de la vue

**Fiche dans la caisse (ordinateur)** : libellé, « Opération n° {n} » et tiers ; montant et statut ; « Date », « Compte », « Catégorie », « Tiers », « Saisie par » ; « Voir le justificatif » ou « Aucun justificatif joint. » ; en bas « Fermer » et « Modifier ou annuler », qui ouvre la page complète.

**Page complète (téléphone et ordinateur)**

- Montant, libellé, statut « Enregistrée » ou « Annulée ».
- « Date », « Compte », « Catégorie », « Payé à », « Saisie par » (nom, rôle, heure), numéro (« OP-2026-0142 »).
- « Justificatif » avec le nom et le poids du fichier.
- « Historique » : une ligne par changement (« 4 oct. 17:31 — catégorie « Autres dépenses » → « Transport », par Dialla »).
- Règle : « Modifiable par son auteur pendant 7 jours si elle n'est ni validée ni dans un mois clôturé. Sinon, on l'annule : une opération inverse est créée et l'originale reste visible, barrée. Rien n'est jamais supprimé. »
- « Modifier » et « Annuler l'opération ».

**Annulation (fenêtre au téléphone, à la place du justificatif et de l’historique sur ordinateur, où « Agrandir », « Télécharger » et « Fermer » s’ajoutent)** : « Annuler cette opération ? », « Une contre-opération de {montant} sera créée sur Espèces, datée d'aujourd'hui. L'opération d'origine reste visible, barrée. », « Motif de l'annulation (obligatoire) », « Retour », puis « Confirmer » au téléphone ou « Confirmer l'annulation » sur ordinateur.

#### User Scenarios & Testing

*Test indépendant* : annuler une dépense avec un motif ; la contre-opération apparaît, l'originale est barrée.

1. **Quand** je confirme, **alors** le montant est barré, le statut devient « Annulée » et la page dit « Annulée par {nom}, aujourd'hui à {heure}. », puis « Contre-opération créée : » avec le montant, le compte et le motif.
2. **Étant donné** une opération annulée, **alors** « Modifier » et « Annuler l'opération » disparaissent. Sur ordinateur, « Confirmer l’annulation » reste grisé sans motif ; ensuite « Opération annulée, contre-opération créée » s’affiche.

#### Non dessiné

- « Modifier » absent quand la règle des 7 jours l'interdit ; motif vide au téléphone ; annulation d'une cotisation, qui rouvre les mois payés.

#### Requirements

- **FR-001** : Le motif d'annulation DOIT être obligatoire.
- **FR-002** : Rien NE DOIT être supprimé ; l'historique montre chaque valeur avant et après.
