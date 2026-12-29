# Feature Specification: Vues PC — caisse

**Feature Branch**: `035-vues-caisse` · **Created**: 2026-12-29 · **Status**: Draft

**Input**: `docs/specs-input/035-vues-caisse/spec-input.md`, qui regroupe les vues 013.6 « Caisse », 013.7 « Nouvelle
dépense », 013.5 « Nouveau transfert », 013.8 « Valider une dépense », 013.1 « Détail d'une opération », 013.2
« Justificatif » et 013.3 « Contrôle et clôture ». Leurs `spec-input.md` font partie de cette spec : textes, messages
et scénarios y sont repris tels quels et ne sont pas recopiés ici.

**Specs parentes** : SPEC 013 (caisse), 011.2 (listes), 011.3 (saisie, confirmations, annulation).

## Maquettes de référence

Artifact de maquette, version `1798353991-c599` : `BO-PC-Caisse`, `BO-PC-Operation`, `BO-PC-Transfert`,
`BO-PC-Validation`, `BO-PC-Operation-Detail`, `BO-PC-Justificatif`, `BO-PC-Cloture`. Planches mobiles inchangées.
Le lot porte sur l'ordinateur (à partir de 1024 px) ; au téléphone rien ne doit régresser.

## Clarifications

### Session 2026-12-29

Réponses prises d'après la maquette récente, les entrées du lot et la carte Trello (déroulé autonome).

- Q: La SPEC 013 (décision du 2026-12-02) fait valider toute dépense ; 013.7/013.8 seulement au-dessus du seuil ? →
  A: La maquette récente fait foi : validation demandée **strictement au-dessus** de 5 000 MRU (paramètre). À 5 000
  ou moins, la dépense est « Enregistrée » et compte aussitôt. **Remplace** la décision du 2026-12-02. L'écart de
  caisse reste toujours à valider. Les dépenses déjà en attente le restent.
- Q: Frais de transfert (écartés le 2026-12-02) ? → A: Repris : saisis avec le transfert, enregistrés comme dépense
  « Frais financiers » du compte de départ, liée au transfert. Le seuil s'applique à cette dépense. **Remplace** la
  décision du 2026-12-02.
- Q: Solde insuffisant : avertissement confirmable (SPEC 013) ou blocage ? → A: Blocage à la saisie d'une dépense et
  d'un transfert (frais compris), à l'écran et par l'API, au téléphone aussi (la règle est métier). La validation
  d'une dépense déjà en attente garde l'avertissement.
- Q: Ajouts au téléphone listés par la carte (effet sur le compte, blocages affichés, annulation 8 s) ? → A: Hors lot,
  à traiter après dessin. Les règles métier (seuil, blocage, motif) valent aux deux formats.
- Q: Motif du refus ? → A: Sur ordinateur, liste de trois motifs et précision facultative ; au téléphone, texte libre
  inchangé. Le motif enregistré est « {motif} » ou « {motif} — {précision} ».
- Q: « Dépense refusée » est-elle annulable ? → A: Oui, 8 secondes, comme la validation.
- Q: Libellé d'un transfert, facultatif aujourd'hui ? → A: Obligatoire (« Indiquez un libellé »), aux deux formats.
- Q: Dépense sans justificatif avec motif (point ouvert n° 41) ? → A: Non dessiné : le justificatif reste obligatoire.
- Q: Clôture avec une opération à valider (point ouvert n° 29) ? → A: Non dessiné : comportement actuel conservé.
- Q: La recette (013.4) ? → A: Hors lot ; son écran ne change pas, sauf ce que partage le formulaire.
- Une dépense « Enregistrée » reste modifiable par son auteur pendant 7 jours, hors mois clôturé, comme le montre
  BO-PC-Operation-Detail (décision du responsable, 2026-12-29 ; amendement de l'ADR-0007).
- Une dépense « À valider » ou « Rejetée » modifiée reste « À valider », même abaissée sous le seuil
- Une dépense refusée puis corrigée repasse toujours « À valider », même sous le seuil.
- Les frais d'un transfert ne se modifient pas seuls : on annule le transfert.
- Ordinateur, justificatif agrandi : le zoom reste proposé (accessibilité au pointeur), bien que la planche ne le
  dessine pas.
- Écarts relevés contre la maquette, tous alignés sur les planches à la demande du responsable. Restent : le zoom du
  justificatif agrandi et les zones de 44 px (accessibilité) ; « Gérer les comptes », « Catégories » et le bloc
  « Subvention / Action », que les planches ne dessinent pas. La fenêtre du justificatif agrandi laisse le menu
  visible mais inactif tant qu'elle est ouverte. L'historique n'annonce aucune notification : il n'en existe pas.

## User Scenarios & Testing

### User Story 1 — Saisir une dépense ou un transfert sous les bonnes règles (P1)

Scénarios : ceux de 013.7 et 013.5. *Test indépendant* : 5 000 MRU est « Enregistrée », 5 001 « À valider » ; un
transfert de 20 000 avec 100 de frais baisse la source de 20 100 et monte la destination de 20 000.

### User Story 2 — Valider, refuser, annuler la décision (P1)

Scénarios : ceux de 013.8. *Test indépendant* : valider, annuler, refuser avec un motif.

### User Story 3 — Lire la caisse, le détail et le justificatif (P1)

Scénarios : ceux de 013.6, 013.1 et 013.2.

### User Story 4 — Contrôler et clôturer (P2)

Scénarios : ceux de 013.3.

### Edge Cases

- Dépense exactement au seuil : pas de validation.
- Modification d'une dépense en attente ramenée au seuil ou dessous : elle devient « Enregistrée ».
- Modification d'une dépense : le seuil et le solde sont recontrôlés, sans compter deux fois son ancien montant.
- Transfert avec frais annulé : la dépense de frais est annulée avec lui `[hypothèse : un seul motif pour les deux]`.
- Annulation d'un refus quand la dépense a changé depuis : refusée avec message.

## Requirements

- **FR-001** : Chaque vue DOIT respecter les `FR-xxx` de son `spec-input.md`, citées `SPEC-013.x/FR-xxx`.
- **FR-002** : Listes, saisie et confirmations suivent 011.2 et 011.3, sans redéfinition.
- **FR-003** : Sur l'écran, la maquette fait foi ; sur une règle métier, la spec parente sauf les « Clarifications ».
- **FR-004** : Le seuil de validation DOIT être un paramètre, 5 000 MRU par défaut, lu par l'API et affiché à l'écran.
- **FR-005** : L'API DOIT refuser une dépense ou un transfert qui rendrait le compte de départ négatif.
- **FR-006** : Un transfert et ses frais DOIVENT être enregistrés ensemble ou pas du tout.
- **FR-007** : Validation, refus, annulation de décision et annulation d'opération DOIVENT être inscrits au journal.
- **FR-008** : Les accès restent ceux de la SPEC 013 (trésorier et administrateur ; décisions et clôture :
  administrateur ; l'auteur ne décide pas de sa dépense).

## Success Criteria

- **SC-001** : 100 % des scénarios des sept vues sont couverts par un test.
- **SC-002** : À 1440 px, textes, actions et états des vues sont ceux des planches, sauf écarts imposés par une règle.
- **SC-003** : Aucun défilement horizontal de 360 à 1920 px ; les parcours au téléphone restent verts.
- **SC-004** : Aucune dépense au-dessus du seuil ne compte dans les soldes sans un second administrateur.

## Assumptions

- Les montants et noms des planches sont des exemples ; « [Banque à confirmer] » reste un repère.
