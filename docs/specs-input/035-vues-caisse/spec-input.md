### SPEC 035 — Vues PC : Caisse

**Type** lot de vues du backoffice · **Branche** `035-vues-caisse` · **Priorité** P1 · **Dépend de** 011.2, 011.3

Mettre les vues PC de ce domaine en conformité avec la maquette du 27 décembre 2026 (version `1798353991-c599`) et avec les specs de vues de la spec fonctionnelle v1.9. Le contenu, les scénarios et les exigences de chaque vue sont dans son propre `spec-input.md` ; ils font partie de cette spec et ne sont pas recopiés ici.

### Vues du lot, dans l'ordre de réalisation

| Vue | Nom | Priorité | Nature | Entrées | Planches PC |
|---|---|---|---|---|---|
| 013.6 | « Caisse » | P1 | nouvelle spec | `docs/specs-input/013.6-caisse/` | BO-PC-Caisse |
| 013.7 | « Nouvelle dépense » | P1 | nouvelle spec | `docs/specs-input/013.7-nouvelle-depense/` | BO-PC-Operation |
| 013.5 | « Nouveau transfert » | P1 | nouvelle spec | `docs/specs-input/013.5-nouveau-transfert/` | BO-PC-Transfert |
| 013.8 | « Valider une dépense » | P1 | nouvelle spec | `docs/specs-input/013.8-valider-depense/` | BO-PC-Validation |
| 013.1 | « Détail d'une opération » | P1 | mise à jour | `docs/specs-input/013.1-detail-operation/` | BO-PC-Caisse, BO-PC-Operation-Detail |
| 013.2 | « Justificatif » | P1 | mise à jour | `docs/specs-input/013.2-justificatif/` | BO-PC-Justificatif |
| 013.3 | « Contrôle et clôture » | P2 | mise à jour | `docs/specs-input/013.3-controle-cloture/` | BO-PC-Cloture |

### Ce qui change sur les planches PC depuis le 26 décembre

Relevé d'après les textes des planches ; les changements purement visuels sont à lire dans la planche.

- **013.6** : Indicateurs « 4 comptes » et « Solde du mois » ; fiche avec historique et justificatif.
- **013.7** : Dépôt du justificatif par glisser (« Glissez une image ou un PDF ici ») ; « Choisissez une image ou un PDF » si le format est refusé.
- **013.5** : Dépôt du justificatif par glisser (« Glissez une image ou un PDF ici »).
- **013.8** : « Précision (facultatif) » avec le motif de refus ; historique dans la fiche ; « Agrandir » le justificatif.
- **013.1** : Écran redessiné dans la coque PC ; justificatif à droite (« Agrandir », « Télécharger ») ; historique ; motif d’annulation obligatoire.
- **013.2** : Vue « Justificatif agrandi » : « Pivoter », « Télécharger », « Fermer ».
- **013.3** : Menu : « Voir le site » et « Se déconnecter » ajoutés (lot 030) ; aucun autre texte changé.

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

- **013.6** : Le filtre par compte se fait en touchant la carte au téléphone, avec le filtre « Compte » sur ordinateur.
- **013.7** : L'effet sur le compte et les blocages manquent au téléphone : à ajouter.
- **013.5** : L'effet sur les comptes et les blocages manquent au téléphone : à ajouter.
- **013.8** : Motif : liste et précision facultative sur ordinateur, texte libre au téléphone. Retenu : l’ordinateur. L'annulation pendant 8 secondes manque au téléphone : à ajouter.
- **013.2** : Aucune sur les actions ; le zoom se fait en pinçant au téléphone, avec « Agrandir » sur ordinateur.

### Non dessiné

À dessiner ou à abandonner avant de coder.

- **013.6** : Opération refusée ou annulée dans la liste ; dépense saisie sans réseau ; caisse sans mois à clôturer.
- **013.7** : Dépense sans justificatif possible, avec motif (SPEC-013/FR-005) : dans la maquette, le justificatif est toujours obligatoire.
- **013.8** : Ma propre dépense, où « Valider » doit être absent ; dépense déjà traitée par un autre administrateur.
- **013.1** : « Modifier » absent quand la règle des 7 jours l'interdit ; motif vide au téléphone ; annulation d'une cotisation, qui rouvre les mois payés.
- **013.2** : Plusieurs justificatifs pour une opération ; fichier PDF ; fichier illisible.
- **013.3** : Clôture avec une opération encore à valider (point ouvert n° 29) ; clôture vue par un trésorier.
